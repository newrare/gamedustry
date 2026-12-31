  /* ===================================================================
     3. ENGINE — reusable plumbing shared by every game. Extend, don't fork.
     =================================================================== */

  function $(id) { return document.getElementById(id); }
  function cssVar(name, value) { document.documentElement.style.setProperty(name, value); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // --- Canvas, design-space scaling and the notch-safe layout -------------
  var canvas = $("game"), ctx = canvas.getContext("2d");

  // The virtual screen every coordinate refers to.
  var view = {
    w: CONFIG.designWidth, h: CONFIG.designHeight,
    scale: 1,          // design px -> screen px
    dpr: 1,            // design px -> DEVICE px: what a backing store is sized in
    insetTop: 0,       // design px eaten by the notch / status bar
    insetBottom: 0     // design px eaten by the home indicator
  };

  // The rectangle gameplay may safely use: below the HUD, above the CTA bar,
  // clear of the device insets, and never closer to the glass than the house
  // margin (see relayout). Recomputed on every resize.
  var Layout = { top: 0, bottom: 0, foot: 0, left: 0, right: 0, w: 0, h: 0, cx: 0, cy: 0 };

  // env(safe-area-inset-*) is only observable through a probe element.
  function safeInsets() {
    var cs = window.getComputedStyle($("safe-probe"));
    return { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
  }

  /* How many device pixels one design pixel is worth — which is what a canvas
     backing store must be sized in, and the single biggest cost a game pays
     per frame.

     NOT `min(devicePixelRatio, 2)`, which is what this used to be. The frame is
     scaled to fit the screen (`view.scale`), so the pixels the display will
     actually show are `scale * devicePixelRatio` per design pixel; anything
     above that is drawn and then thrown away by the downscale. On a 390x844
     phone at DPR 3 the old rule sized the canvas 1440x2560 = 3.69 Mpx while the
     screen shows 1170x2080 = 2.43 Mpx, and every frame paid the difference.

     Measured with `node tools/lab/bench-fill.mjs`, one render of vipera:
     3.35 ms at 0.92 Mpx, 11.99 ms at 2.43 Mpx, 17.57 ms at 3.69 Mpx — against
     a 16.7 ms budget at 60 fps. A desktop at DPR 1 was already at 0.92 Mpx and
     a phone at 3.69, which is the whole reason one stuttered and the other
     never did, on every game at once.

     Clamped to [1, 2]: never under the design resolution, never over the old
     ceiling, so a desktop keeps exactly the pixels it had.

     `CONFIG.pixelRatioMax` lowers that ceiling for one game (1 to 2). Fill is
     what a phone's GPU runs out of first, and a game whose frame is thick
     strokes over a soft ground reads the same at 1.5 device px per design px
     as at 2 — for 44% fewer pixels. It is read on every fit, so a game may
     change it and call `fitCanvas()` to step its own resolution down on a
     device that cannot hold the frame rate (games/chainring, THE QUALITY
     GOVERNOR); `view.dpr` follows, and so does every cache keyed on it. */
  function pixelRatio(scale) {
    var cap = CONFIG.pixelRatioMax > 0 ? clamp(CONFIG.pixelRatioMax, 1, 2) : 2;
    return clamp(scale * (window.devicePixelRatio || 1), 1, cap);
  }

  /* The default cap of the tall frame (fitCanvas): 720 x 1680 is 9:21. */
  var TALL_MAX = 1680;

  function fitCanvas() {
    var winW = window.innerWidth, winH = window.innerHeight;

    /* CONFIG.layout.framePad reserves a margin of SCREEN pixels around the
       frame before the scale is computed. A playable leaves it at 0 — an ad
       fills its container, always — while the web target sets it on a desktop
       window so the dressing of packages/frame-web is not cut off by the edge
       of the screen. It may be an accessor (see packages/platform/web.js), so
       it is read on every fit rather than cached. */
    var pad = CONFIG.layout.framePad || 0;
    var vw = Math.max(1, winW - pad * 2), vh = Math.max(1, winH - pad * 2);

    /* THE TALL FRAME. A phone is taller than 9:16 — 9:19.5 to 9:21 — and a
       frame fixed at 1280 left a band above and below it, which a store app
       in full screen shows as two empty strips. A game that sets
       `CONFIG.designHeightMax` lets the frame GROW instead: the width stays
       720 and the scale is the same in both axes (nothing is ever stretched),
       and the design height becomes whatever the screen's ratio asks for, up
       to that cap. Layout follows, so a game anchored on Layout and `view.h`
       spreads into the new room; a screen wider than 9:16 (a desk, a tablet,
       the site's 9:16 modal) still gets 1280 exactly. `--frame-h` is the
       frame's height for the stylesheet, `--frame-dy` half of what was added,
       for a layer composed in the 1280 space that has to stay centred, and
       `--frame-k` the ratio of the two heights, unitless, for the one view
       that is stretched rather than grown (the village).
       EVERY game grows: a frame that takes the whole screen is the rule
       (Poki's for one, a store app's in full screen for another), so the cap
       is TALL_MAX — 9:21, the tallest phone ratio in use — unless a game
       names its own. `designHeightMax: 1280` is the way back to the
       letterbox, for a game whose world cannot spread. */
    var baseH = CONFIG.designHeight;
    var scale = Math.min(vw / view.w, vh / baseH);
    var maxH = Math.max(baseH, CONFIG.designHeightMax == null ? TALL_MAX : CONFIG.designHeightMax);
    view.h = Math.max(baseH, Math.min(maxH, Math.floor(vh / scale)));
    cssVar("--frame-h", view.h + "px");
    cssVar("--frame-dy", ((view.h - baseH) / 2).toFixed(1) + "px");
    cssVar("--frame-k", (view.h / baseH).toFixed(4));
    view.scale = scale;
    var dpr = view.dpr = pixelRatio(scale);

    // Backing store at design size x DPR; the frame transform does the rest.
    canvas.width  = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);                // draw in design px
    cssVar("--scale", scale);

    // Letterbox bars already push the frame away from the notch: only the
    // remaining overlap has to be padded, converted to design px.
    var ins = safeInsets(), bar = Math.max(0, (winH - view.h * scale) / 2);
    view.insetTop    = Math.max(0, (ins.top - bar) / scale);
    view.insetBottom = Math.max(0, (ins.bottom - bar) / scale);
    cssVar("--inset-top", view.insetTop.toFixed(1) + "px");
    cssVar("--inset-bottom", view.insetBottom.toFixed(1) + "px");

    relayout();
  }

  /* THE HOUSE MARGIN. Nothing the player has to read or touch may sit against
     the edge of the frame: a phone rounds its corners, a gesture bar eats the
     last few pixels, and a figure printed one pixel from the glass reads as a
     bug whatever the device. 26 design px is the number the rest of the motor
     already uses — the HUD band's own side padding, the web shell's two round
     controls, the level map's footer — so it is the one written here.

     It is a FLOOR on the four edges, never an addition: a band that already
     reserves more keeps exactly what it reserved, which is why a playable is
     untouched (its HUD is 150 px and its CTA bar 112). The edge it actually
     bites is the BOTTOM of the web and android builds, where
     packages/platform/web.js zeroes `ctaHeight` and `Layout.bottom` fell on
     the last row of the frame — every instrument a game anchors there (the
     shield rail of games/arcider, the hand label of games/slipdeck, the spin
     gauge of games/spinshock) was flush against the glass.

     A game may raise it through CONFIG.layout.safePad; nothing may lower it
     below zero, and a game that wants its world to bleed off an edge (a lava
     lake, a scrolling lane, a shockwave) draws that outside Layout, which is
     the play band and not a clip rect.

     THE FOOT BAR IS `Layout.foot`, NOT `Layout.bottom`. The web target's
     round carries one bar along the bottom edge — the level's stars and the
     notices' "!" on the left, MENU / GUIDE / HELP / OPTIONS on the right
     (packages/webshell/view.css, THE FOOT BAR) — and it takes no band out of
     `Layout`: it is an overlay, so the world still runs under it and a game
     may draw THROUGH it. What a game may not do is stand an INSTRUMENT or a
     word in it, and `Layout.foot` is the line it stops at: the top of that
     bar (`CONFIG.layout.footHeight`, written by packages/platform/web.js) and
     plain `Layout.bottom` where there is no bar, so a playable — whose CTA
     band is already taller — is untouched. A cannon, a launcher, a queue of
     shots: anchored on `Layout.foot`, never on `Layout.bottom`. */
  var SAFE_PAD = 26;

  function relayout() {
    var m = CONFIG.layout;
    var pad = Math.max(0, m.safePad == null ? SAFE_PAD : m.safePad);
    Layout.top    = view.insetTop + Math.max(m.hudHeight, pad);
    Layout.bottom = view.h - view.insetBottom - Math.max(m.ctaHeight, pad);
    Layout.foot   = view.h - view.insetBottom - Math.max(m.ctaHeight, m.footHeight || 0, pad);
    Layout.left   = Math.max(m.sideMargin, pad);
    Layout.right  = view.w - Math.max(m.sideMargin, pad);
    Layout.w = Layout.right - Layout.left;
    Layout.h = Layout.bottom - Layout.top;
    Layout.cx = (Layout.left + Layout.right) / 2;
    Layout.cy = (Layout.top + Layout.bottom) / 2;
    /* Not while the pictures load (preloadImages): a game rebuilds its caches
       here, and the art it bakes them from is half there. The resize is owed
       instead, and paid once the last picture is in. */
    if (preloading) { resizeOwed = true; return; }
    if (typeof Game !== "undefined" && Game && Game.onResize) Game.onResize();
  }
  var preloading = false, resizeOwed = false;

  window.addEventListener("resize", fitCanvas);
  window.addEventListener("orientationchange", fitCanvas);

  // --- Input: mouse + touch unified, mapped into design coordinates -------
  // Also exposes `at()` so the desktop keyboard fallback (section 7) can
  // synthesize a tap without a real pointer.
  var Input = (function () {
    var L = { down: [], move: [], up: [] };
    function toDesign(cx, cy) {
      var r = canvas.getBoundingClientRect();          // accounts for the scale
      return { x: (cx - r.left) / r.width * view.w, y: (cy - r.top) / r.height * view.h };
    }
    function send(type, p, e) {
      for (var i = 0; i < L[type].length; i++) L[type][i](p, e);
    }
    /* WHEN THE FINGER LANDED, not when the handler ran: `p.t`, in the clock of
       performance.now(). A touch is stamped by the system as it happens and
       handed to the page when the main thread is free — a frame later on a
       phone that is busy drawing one — so a game judged on timing reads the
       stamp (Beat.at(p.t)) and a late handler no longer makes a late tap. A
       stamp that is not in that clock (an old WebView counts from 1970), in
       the future or stale is replaced by the time the handler ran. */
    var lag = 0;                 // the last press: ms between the finger and its handler
    function stampOf(e) {
      var n = performance.now(), t = e ? e.timeStamp : 0;
      if (!(t > 0 && t <= n + 4 && n - t < 400)) t = n;
      if (e && (e.type === "touchstart" || e.type === "mousedown")) lag = n - t;
      return t;
    }
    /* ONE FINGER, unless the game asks for more. The single-touch path is
       the one every game was written against and it is kept as it was: the
       point is the first touch still on the glass. A game that sets
       `CONFIG.multiTouch = true` gets every finger instead, each event
       carrying its own `p.id` (the touch's identifier, "mouse" for the
       mouse) and read out of `changedTouches`, so a thumb held on a dial
       and a second finger tapping a button are two gestures
       (games/parrynormal). */
    function emit(type, e) {
      if (CONFIG.multiTouch && e.changedTouches) {
        for (var j = 0; j < e.changedTouches.length; j++) {
          var c = e.changedTouches[j], q = toDesign(c.clientX, c.clientY);
          q.id = c.identifier; q.t = stampOf(e);
          send(type, q, e);
        }
        return;
      }
      var t = (e.touches && e.touches[0]) ? e.touches[0]
            : ((e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : e);
      var p = toDesign(t.clientX, t.clientY);
      p.t = stampOf(e);
      if (CONFIG.multiTouch) p.id = "mouse";
      send(type, p, e);
    }
    canvas.addEventListener("mousedown", function (e) { emit("down", e); });
    canvas.addEventListener("mousemove", function (e) { emit("move", e); });
    window.addEventListener("mouseup",   function (e) { emit("up",   e); });
    canvas.addEventListener("touchstart",  function (e) { e.preventDefault(); emit("down", e); }, { passive: false });
    canvas.addEventListener("touchmove",   function (e) { e.preventDefault(); emit("move", e); }, { passive: false });
    canvas.addEventListener("touchend",    function (e) { e.preventDefault(); emit("up",   e); }, { passive: false });
    canvas.addEventListener("touchcancel", function (e) { emit("up", e); });
    // Fire a synthetic pointer event at a design-space point. `e` is null:
    // listeners must not depend on the raw DOM event.
    function at(type, x, y) {
      var p = { x: x, y: y, t: performance.now() };
      for (var i = 0; i < L[type].length; i++) L[type][i](p, null);
    }
    /* A whole synthetic flick: down at the centre of the play area, one move
       `dist` to the side, then up. This is how the desktop keyboard fallback
       (section 7) drives a swipe game — the gesture goes through the same
       down/move/up path as a finger, so a game never grows a second input
       API for the arrow keys. dir is -1 (left) or +1 (right), "up" for an
       upward flick (a game that opts in with CONFIG.swipeUp — triverse's jump)
       or "down" for a downward one (CONFIG.swipeDown — gelatile's four ways). */
    function swipe(dir, dist) {
      var d = dist == null ? 150 : dist, x = Layout.cx, y = Layout.cy;
      if (dir === "up") { at("down", x, y); at("move", x, y - d); at("up", x, y - d); return; }
      if (dir === "down") { at("down", x, y); at("move", x, y + d); at("up", x, y + d); return; }
      at("down", x, y);
      at("move", x + dir * d, y);
      at("up",   x + dir * d, y);
    }
    return { on: function (type, fn) { L[type].push(fn); }, at: at, swipe: swipe,
             lag: function () { return lag; } };
  })();

  // --- Loop: rAF with clamped dt, pausable when the ad is not visible -----
  var Loop = (function () {
    var running = false, paused = false, last = 0, u = null, r = null, rate = 1;
    /* THE HANDLE IS THE WHOLE POINT. There is exactly ONE rAF chain, and `raf`
       is it. Without it `start()` scheduled a chain every time it was called
       while the old one was still alive — and the old one only checks
       `running`, which start() had just set back to true — so two chains ran
       side by side, each calling update AND render, the world advancing at
       twice the rate and the frame drawn twice over itself. A third call made
       three. The guard below is what makes a round mount once, whoever asks
       and however often; `stop()` cancels the pending frame instead of merely
       flagging it, so a restart in the same frame cannot resurrect it either.
       See the TODO entry "a TAP reloads the game view". */
    var raf = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = Math.min((now - last) / 1000, 0.05);   // clamp tab-switch gaps
      last = now;
      if (!paused) { if (u) u(dt * rate); if (r) r(); }
      if (running) raf = requestAnimationFrame(frame);
    }
    return {
      /* Idempotent: asking a running loop to start re-arms it — the callbacks,
         the time scale and the clock — and keeps the one chain it already has.
         A paused loop is un-paused by it, which is what a round starting from
         behind an open card expects. */
      start: function (uu, rr) {
        u = uu; r = rr; paused = false; rate = 1; last = performance.now();
        if (running) return;
        running = true;
        raf = requestAnimationFrame(frame);
      },
      stop:  function () { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
      pause: function () { paused = true; },
      resume:function () { paused = false; last = performance.now(); },
      /* SLOW MOTION, one number. The frame keeps rendering at full rate and the
         simulation is handed a shorter `dt`, so the world, the round clock and
         the game's own update slow down together — the same reason Loop.pause()
         freezes all three at once. `start` resets it, so a rate left behind by
         one round can never leak into the next. The motor never changes it
         itself; the web target ramps it down for the three-star finish. */
      rate: function (k) { if (k != null) rate = Math.max(0, k); return rate; },
      isRunning: function () { return running; },
      // Turning right now: started and not paused.
      live: function () { return running && !paused; }
    };
  })();
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { Loop.pause(); Music.pause(); }
    else { Loop.resume(); Music.resume(); }
  });

  // --- Sound: WebAudio synth (zero assets) + optional embedded clips ------
  var Sound = (function () {
    var actx = null;
    /* Muted is a switch, not a volume: the web target's OPTIONS panel flips it
       and persists it (packages/webshell). A playable never touches it, so it
       is false for the whole life of a creative. It gates the two leaves —
       beep() and clip() — and therefore arp() and cue() as well. */
    var muted = false;
    function ensure() {
      if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
      if (actx && actx.state === "suspended") actx.resume();   // iOS: user gesture
      return actx;
    }
    function beep(freq, dur, type, vol) {
      if (muted) return;
      var a = ensure(); if (!a) return;
      var o = a.createOscillator(), g = a.createGain(), v = (vol == null ? 0.3 : vol);
      o.type = type || "sine"; o.frequency.value = freq || 440;
      g.gain.setValueAtTime(0.001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(v, a.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + (dur || 0.15));
      o.connect(g); g.connect(a.destination);
      o.onended = release(o, g);
      o.start(); o.stop(a.currentTime + (dur || 0.15));
    }
    /* Pull a voice back out of the graph the moment it is done, instead of
       leaving the GainNode wired to the destination until something collects
       it. Do NOT read more into this than it is: measured with
       tools/lab/bench-audio.mjs (which counts the nodes Chrome itself reports,
       and whose --leak flag replays the version without these three lines),
       Chrome reclaims a finished voice at the next GC either way — 64 of 78
       nodes with the release, 54 of 64 without, and the audio thread's render
       capacity is the same 0.2% in both. So this is hygiene, not the fix for
       anything: it makes the release immediate and independent of an engine's
       GC rather than trusting every mobile browser to do what Chrome does. */
    function release(node, g) {
      return function () { try { node.disconnect(); g.disconnect(); } catch (e) {} };
    }
    // Rising run of notes — the cheapest "you did something great" cue.
    function arp(freqs, step, dur, type, vol) {
      for (var i = 0; i < freqs.length; i++) {
        (function (f, d) { setTimeout(function () { beep(f, dur || 0.12, type || "triangle", vol); }, d); })(freqs[i], i * (step || 55));
      }
    }
    /* --- Embedded clips ---------------------------------------------------
       Played through WebAudio rather than <audio> elements: a buffer source
       per shot means rapid repeats overlap instead of cutting each other off,
       and `rate` can pitch a sample up as a combo grows. Decoding happens once
       inside unlock() (i.e. in the start gesture, which iOS requires); until a
       buffer is ready the call falls back to an <audio> element so no cue is
       ever silently dropped.                                                */
    var buffers = {}, pending = {}, tags = {};

    function dataToBytes(uri) {
      var b64 = uri.slice(uri.indexOf(",") + 1);
      var bin = atob(b64), n = bin.length, bytes = new Uint8Array(n);
      for (var i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    }
    /* A clip is either an embedded data URI (the playable, where the file has
       to be one document) or a URL (the web build, where the same bytes ship
       as a file — a data URI is ~33% bigger and cannot be cached). Both end up
       as the same ArrayBuffer, so nothing below this line knows the difference. */
    function fetchBytes(src, ok, fail) {
      if (src.slice(0, 5) === "data:") {
        try { ok(dataToBytes(src)); } catch (e) { fail(); }
        return;
      }
      var xhr = new XMLHttpRequest();
      xhr.open("GET", src, true);
      xhr.responseType = "arraybuffer";
      xhr.onload = function () { if (xhr.response) ok(xhr.response); else fail(); };
      xhr.onerror = fail;
      try { xhr.send(); } catch (e) { fail(); }
    }
    function decode(k) {
      var a = actx; if (!a || !a.decodeAudioData || !ASSETS.sounds[k]) return;
      if (buffers[k] || pending[k]) return;
      pending[k] = true;
      fetchBytes(ASSETS.sounds[k], function (bytes) {
        try {
          a.decodeAudioData(bytes,
            function (buf) { if (pending[k]) buffers[k] = buf; pending[k] = false; },
            function () { pending[k] = false; });
        } catch (e) { pending[k] = false; }
      }, function () { pending[k] = false; });
    }
    /* A BED THAT IS NOT ALWAYS PLAYING is not decoded until it is asked for.
       A game whose music is several long tracks — one per biome, chainring —
       ships the extra ones as `music<Name>` (`musicNova`), and decodeAll
       leaves them alone: five three-minute beds decoded at once are ~170 MB
       of samples on a phone that only ever plays one of them. Music asks for
       the one it is about to play (`load`) and lets go of the one it left
       (`drop`). The plain `music` key is decoded with everything else, as it
       always was. */
    function lazy(k) { return k !== "music" && /^music[A-Z0-9]/.test(k); }
    function decodeAll() {
      Object.keys(ASSETS.sounds).forEach(function (k) { if (!lazy(k)) decode(k); });
    }
    function clip(name, vol, rate) {
      if (muted) return;
      // A key the game's manifest hands to the house kit (`sfx`): its variant
      // plays — or nothing, for a key mapped to "empty" (no sound picked yet).
      var id = CONFIG.sfx && CONFIG.sfx[name];
      if (id) { if (id !== "empty") shoot(id, vol, rate); return; }
      var src = ASSETS.sounds[name]; if (!src) return;
      var a = ensure(), buf = buffers[name];
      if (a && buf) {
        var node = a.createBufferSource(), g = a.createGain();
        node.buffer = buf;
        node.playbackRate.value = rate == null ? 1 : clamp(rate, 0.5, 4);
        g.gain.value = vol == null ? 1 : clamp(vol, 0, 1);
        node.connect(g); g.connect(a.destination);
        node.onended = release(node, g);
        node.start();
        return;
      }
      if (!tags[name]) tags[name] = new Audio(src);            // not decoded yet
      try {
        tags[name].volume = vol == null ? 1 : clamp(vol, 0, 1);
        tags[name].playbackRate = rate == null ? 1 : clamp(rate, 0.5, 4);
        tags[name].currentTime = 0; tags[name].play();
      } catch (e) {}
    }
    /* One cue, two ways to play it: the embedded sample when the game ships
       one under `name`, otherwise the synthesized fallback. The shared shell
       uses this so the end screen sounds designed in a game with an sfx pack
       and still sounds like something in a game with zero assets. `rate` also
       shifts the fallback pitch, so both paths follow the same melody.      */
    function cue(name, vol, rate, freq, dur, type) {
      if (ASSETS.sounds[name] || (CONFIG.sfx && CONFIG.sfx[name])) return clip(name, vol, rate);
      beep((freq || 440) * (rate == null ? 1 : rate), dur, type || "triangle", vol == null ? 0.3 : vol * 0.4);
    }
    /* --- The house kit ----------------------------------------------------
       What the SHELL sounds like, the same in every game: a ROLE is what a
       moment means (`tap`, `open`, `coin`, `star`, `reward`, `fail`…) and the
       builder injects its takes as ASSETS.sounds["kit-<role>-<variant>-<n>"],
       with CONFIG.kit[id] = { key, n } beside them — the id is the
       role's name for a shell role, `role/variant` for a gameplay one
       (tools/build/build.mjs, cut by tools/lab/cut-kit.mjs out of
       assets/audio/kit/kit.json). Every take
       leaves the cutter at one loudness, so `vol` here is MIX — this moment
       against the others — and never a correction of the file.

       Two takes of a role never play twice in a row, so a tab tapped ten
       times does not sound like a recording. A take is played as it was cut —
       its pitch included — and nothing is detuned at random: the only `rate`
       is the caller's, and for a ladder (the stars, the coins) it IS the
       melody.

       `open` and `close` are the view system's own doors (packages/webshell/
       view.js plays them on every card and every view), and a door is the
       quietest thing that can be said: it waits for the end of the current
       task, and any other role played in that task takes its place — a reward
       card opening says "reward", not "open, reward". Several doors in one
       task (a stack peeled to the floor) are one door. Neither plays before
       the first gesture has made a context: a door at boot is not a sound.

       A GAME reaches the kit without a line of code changing: its manifest
       maps the keys it already plays to variants of the gameplay roles
       (`"sfx": { "gem": "pickup/glass" }`) — a crash in one game is not a
       crash in another — the builder injects that as CONFIG.sfx, and
       `Sound.clip("gem")` plays the variant instead of an embedded clip. Its
       signature sounds stay clips. */
    var UI_FALLBACK = {                       // [freq, dur] of the synth stand-in
      tap: [520, 0.05], open: [620, 0.07], close: [460, 0.07], deny: [220, 0.12],
      tick: [480, 0.05], coin: [900, 0.05], score: [900, 0.14], star: [660, 0.16],
      gain: [980, 0.12], buy: [900, 0.12], draw: [380, 0.08], reward: [1180, 0.2],
      win: [660, 0.2], fail: [200, 0.45],
      pickup: [880, 0.08], bonus: [1180, 0.2], combo: [990, 0.14], power: [520, 0.25],
      malus: [260, 0.2], crash: [120, 0.35], move: [600, 0.06],
      launch: [700, 0.08], hit: [820, 0.06], bounce: [300, 0.05], burst: [1000, 0.12],
      toggle: [560, 0.04], card: [480, 0.05], miss: [240, 0.15], warn: [330, 0.2],
      world: [180, 0.25], goal: [1320, 0.3], defeat: [160, 0.5],
      select: [520, 0.05], refuse: [220, 0.12]
    };
    var lastTake = {}, door = null, doorTimer = null;
    function shoot(id, vol, rate) {
      var k = CONFIG.kit && CONFIG.kit[id], r = rate == null ? 1 : rate;
      if (!k || !k.n) {
        var f = UI_FALLBACK[id.split("/")[0]] || [440, 0.1];
        beep(f[0] * r, f[1], "triangle", (vol == null ? 1 : vol) * 0.3);
        return;
      }
      var i = 0;
      if (k.n > 1) {
        var prev = lastTake[id] == null ? -1 : lastTake[id];
        i = Math.floor(Math.random() * (prev < 0 ? k.n : k.n - 1));
        if (prev >= 0 && i >= prev) i++;
      }
      lastTake[id] = i;
      clip(k.key + "-" + (i + 1), vol, r);
    }
    function ui(role, vol, rate) {
      if (role === "open" || role === "close") {
        if (!actx) return;
        door = [role, vol, rate];
        if (!doorTimer) doorTimer = setTimeout(function () {
          doorTimer = null;
          var d = door; door = null;
          if (d) shoot(d[0], d[1], d[2]);
        }, 0);
        return;
      }
      door = null;
      shoot(role, vol, rate);
    }

    function unlock() { var a = ensure(); decodeAll(); return a; }
    return {
      unlock: unlock, beep: beep, arp: arp, clip: clip, cue: cue, ui: ui,
      setMuted: function (v) { muted = !!v; },
      isMuted: function () { return muted; },
      ctx: function () { return actx; },              // no resume: for Music
      buffer: function (name) { return buffers[name] || null; },
      load: decode,
      drop: function (k) { if (lazy(k)) { delete buffers[k]; pending[k] = false; } }
    };
  })();

  /* --- Music: a discreet background loop ---------------------------------
     A game ships the track as ASSETS.sounds.music and tunes CONFIG.music
     { volume, fade }. Two things matter for a bed that plays under a whole
     session:

     * it must sit far under the sfx — the default volume is 0.12, and the
       track should never fight the callouts;
     * it must not click when it wraps. Rather than trusting the file to be a
       seamless loop, the same buffer is re-scheduled every (duration - fade)
       seconds and every pass fades in and out over `fade`, so the tail of one
       pass crossfades into the head of the next. Any track loops pleasantly,
       and the very first pass fades in instead of slamming on.

     ONE FILE, SEVERAL BEDS. What loops is a SECTION of the track, and by
     default that section is the whole file at speed. `Music.play(section)`
     names another one:

        Music.play({ from: 76, length: 36 })        // a stretch of the track
        Music.play({ from: 0, length: 40, rate: 0.85, gain: 0.5 })

     `from` and `length` are seconds inside the file, `rate` is the playback
     speed (which pitches it with it) and `gain` a multiplier on
     CONFIG.music.volume. A three-minute track is therefore five different
     beds — one per biome, entering the music at its own offset — plus a
     quiet, slower window for the menus, and none of them costs a byte more
     than the file already costs. The section is what the crossfade loops, so
     "reaching the end" is the seam and it fades out and back in like any
     other pass. Switching section CROSSFADES: the passes in flight fade out
     over `fade` while the new one fades in, so a biome change is not a
     restart and never clicks.

     SEVERAL FILES, AND A GRID PER SECTION. A section may name the TRACK it
     is cut from (`track: "musicNova"`, a key of ASSETS.sounds — `music` when
     it names none), which is how a game with one long bed per biome plays
     them (chainring); a `music<Name>` track is decoded the first time it is
     asked for and let go once another one has taken over (Sound.load/drop).
     And a section may carry its OWN beat grid — `bpm`, `beatOffset` (seconds
     into the FILE of any beat of it) and `beats` (how many beats one pass
     keeps before it wraps):

        Music.play({ track: "musicNova", from: 40.08, length: 62,
                     bpm: 144, beatOffset: 0.07, beats: 144 })

     A gridded section at speed anchors Beat on its first beat and wraps on a
     whole number of beats, so a game on the beat stays on it inside any
     stretch of any track — not only the whole file, which is all CONFIG.music
     can describe.

     A SEAM ON THE BAR. The default wrap above crossfades the section's last
     `fade` seconds into its first ones, which is click-free but not musical:
     the head starts `fade` seconds early, so its beats land between the
     tail's, and the loop's first downbeat is faded in from nothing. A section
     (or CONFIG.music, for every section of the game) that names a `seam`
     loops the other way. Its `length` is taken as the loop itself — cut on
     whole bars, so `from + length` is the same beat of the bar as `from` —
     and every pass advances by exactly that much. The crossfade lasts `seam`
     seconds of the file and ENDS on the loop point: the outgoing pass plays
     the bars that lead up to `from + length`, the incoming one plays the bars
     that lead up to `from` (its pre-roll), both on equal-power curves, and the
     downbeat lands once, at full level, in the pass that carries on. Where
     there is no pre-roll to take (`from` near 0) the rest of the crossfade is
     taken past the loop point instead, out of the music that follows it.

        music: { volume: 0.12, fade: 1.6, seam: 1,
                 menu: { from: 72, length: 12, rate: 0.85, gain: 0.5 } }

     A gridded section (`bpm` + `beats`) loops on its beats rather than on its
     length, and so does the beat-locked whole file (CONFIG.music's
     `loopBeats`): what is left of the file past the loop is the post-roll.
     A playable's cut is cut one seam early, so its first window has a
     pre-roll too, and `CONFIG.music.cut` names that window — it is what a
     null section plays (see cutOf).

     `tools/lab/loop-points.mjs` measures which lengths of a window loop
     cleanly; docs/MUSIC.md is the procedure.

     Scheduling is done with a look-ahead timer against the WebAudio clock,
     which keeps the seam sample-accurate even when the rAF loop is paused.  */
  var Music = (function () {
    var KEY = "music";
    var LOOKAHEAD = 3.0;          // seconds of schedule kept ahead of the clock
    var TICK_MS = 500;
    var TAG_AFTER = 16;           // ticks to wait for the decode before <audio>
    var master = null, timer = null, voices = [], tag = null;
    var playing = false, nextAt = 0, waited = 0, level = 0, fade = 1.6;
    var muted = false;            // the web target's OPTIONS switch, persisted
    var origin = 0;               // audio-clock time of the track's beat 0
    var want = null;              // the section asked for, as the caller wrote it
    var cur = null;               // that section resolved against the buffer
    var heard = null;             // the track the passes in flight come from
    function trackOf(o) { return (o && o.track) || KEY; }

    function cfg() {
      var m = CONFIG.music || {};
      level = m.volume == null ? 0.12 : clamp(m.volume, 0, 1);
      fade  = m.fade   == null ? 1.6  : m.fade;
    }
    /* A section against the DECODED buffer, which is the only place its length
       is known: `from` / `len` are seconds inside the file, so one pass lasts
       len / rate of wall-clock time. `plain` says the section is the whole
       file at speed — the one case where the beat grid (see Beat) still means
       anything, since an offset or a rate moves every beat of it. */
    function resolve(o, dur) {
      var s = o || cutOf() || {}, m = CONFIG.music || {};
      var from = clamp(s.from > 0 ? s.from : 0, 0, Math.max(dur - 2, 0));
      var len = s.length > 0 ? Math.min(s.length, dur - from) : dur - from;
      var rate = s.rate > 0 ? clamp(s.rate, 0.25, 4) : 1;
      var plain = from === 0 && rate === 1 && len >= dur - 0.05;
      /* The loop a seam wraps on, in seconds of the file: a section's own
         grid (`beats` of `bpm`), the beat-locked whole file (CONFIG.music's
         `loopBeats`), or the section's length. */
      var body = len;
      if (s.bpm > 0 && s.beats > 0 && s.beats * 60 / s.bpm <= len) body = s.beats * 60 / s.bpm;
      else if (plain && !(s.bpm > 0) && m.bpm > 0 && m.loopBeats > 0 && m.loopBeats * 60 / m.bpm <= len) {
        body = m.loopBeats * 60 / m.bpm;
      }
      body = Math.max(body, 1);
      return {
        track: trackOf(s), from: from, len: Math.max(len, 1), rate: rate,
        gain: s.gain == null ? 1 : clamp(s.gain, 0, 4),
        fade: s.fade > 0 ? s.fade : fade,
        body: body, seam: seamOf(s, from, body, dur),
        plain: plain,
        per: s.bpm > 0 ? 60 / s.bpm : 0, offset: s.beatOffset || 0, beats: s.beats || 0
      };
    }
    /* What "the whole of what this build ships" means. A playable embeds a
       short cut of the track, and a cut looped on the bar carries a pre-roll
       in front of its window: `CONFIG.music.cut` names that window, and it is
       what a null section plays. The web build ships the whole track instead
       and drops the field (tools/build/build.mjs, webMusic). */
    function cutOf() { var m = CONFIG.music; return (m && m.cut) || null; }
    /* The bar-locked seam (see above): how much of the crossfade is taken
       before the loop point (`pre`, out of what precedes `from`) and after it
       (`post`, out of what follows `from + len`), in seconds of the file —
       or null for a section that keeps the plain wrap. */
    function seamOf(s, from, body, dur) {
      var x = s.seam != null ? s.seam : (CONFIG.music || {}).seam;
      if (!(x > 0)) return null;
      x = Math.min(x, body * 0.45);
      var pre = Math.min(x, from);
      var post = Math.max(Math.min(x - pre, dur - from - body), 0);
      // The whole file has nothing on either side to fade over: plain wrap.
      return pre + post >= 0.05 ? { pre: pre, post: post } : null;
    }
    // Equal-power ramp of `param` over [t0, t0 + d]: up to `peak`, or down from it.
    function bend(param, t0, d, peak, up) {
      var STEPS = 8;
      param.setValueAtTime(up ? 0 : peak, t0);
      for (var i = 1; i <= STEPS; i++) {
        var u = i / STEPS * Math.PI / 2;
        param.linearRampToValueAtTime(peak * (up ? Math.sin(u) : Math.cos(u)), t0 + d * i / STEPS);
      }
    }
    function same(a, b) {
      return !!a && !!b && a.track === b.track && a.from === b.from && a.len === b.len &&
             a.rate === b.rate && a.gain === b.gain;
    }
    /* Where, inside one pass, the grid's first beat falls — or null when the
       section has no grid to ride. A section's own grid wins; the whole file
       at speed falls back on CONFIG.music's, as it always did. */
    function gridLead(s) {
      if (s.rate !== 1) return null;
      if (s.per) return s.offset + Math.ceil((s.from - s.offset) / s.per - 1e-6) * s.per - s.from;
      return s.plain ? ((CONFIG.music || {}).beatOffset || 0) : null;
    }
    /* How far one pass advances before the next one is queued, in seconds of
       the FILE. A beat-locked track (CONFIG.music.bpm + loopBeats, see Beat)
       advances by a whole number of beats, so the pulse crosses the seam
       without shifting and the musical clock stays valid for the whole
       session; whatever is left of the section past that point is what the
       crossfade eats. Any other track keeps the plain "length minus fade"
       wrap.                                                                 */
    function advance(s) {
      var m = CONFIG.music || {};
      if (s.seam) return s.body;                // the section IS the loop
      if (s.per && s.beats > 0 && s.rate === 1) {
        var own = s.beats * s.per;
        if (own > 0.5 && own <= s.len) return own;
      }
      if (s.plain && !s.per && m.bpm > 0 && m.loopBeats > 0) {
        var body = m.loopBeats * 60 / m.bpm;
        if (body > 0.5 && body <= s.len) return body;
      }
      return s.len - Math.min(s.fade, s.len * 0.45);
    }
    // Queue passes until the schedule reaches LOOKAHEAD past "now".
    function schedule(a, buf) {
      if (cur.seam) { scheduleSeam(a, buf); return; }
      var s = cur, adv = advance(s);
      var f = clamp(s.len - adv, 0.05, s.len * 0.45);
      // The same three lengths in wall-clock seconds: a rate stretches a pass.
      var pass = s.len / s.rate, wf = f / s.rate, wadv = adv / s.rate;
      while (nextAt < a.currentTime + LOOKAHEAD) {
        var at = Math.max(nextAt, a.currentTime + 0.05);
        var src = a.createBufferSource(), g = a.createGain();
        src.buffer = buf;
        if (s.rate !== 1) src.playbackRate.value = s.rate;
        /* The section's own level lives on the PASS, not on the master: the
           master is what duck() and pause() own, and putting the level here is
           what makes a switch between two sections of different volume one
           crossfade instead of a ramp across both of them. */
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(s.gain, at + wf);
        g.gain.setValueAtTime(s.gain, at + pass - wf);
        g.gain.linearRampToValueAtTime(0.0001, at + pass);
        src.connect(g); g.connect(master);
        src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} };
        src.start(at, s.from, s.len);
        src.stop(at + pass + 0.1);
        voices.push({ src: src, gain: g });
        if (voices.length > 6) voices.shift();
        // Beat 0 of the first pass anchors the grid: every later pass lands a
        // whole number of beats after it, so the anchor never moves.
        if (!origin) { var lead = gridLead(s); if (lead !== null) origin = at + lead; }
        nextAt = at + wadv;                     // next pass overlaps the tail
      }
    }
    /* The bar-locked loop. `nextAt` is the wall-clock time `from` plays at —
       the loop point — and a pass starts its pre-roll ahead of it, so the
       crossfade into it is [nextAt - pre, nextAt + post] in wall time, the
       same window the pass before it fades out over. A first pass fades in
       over that window too, which lands the section on its own downbeat. */
    function scheduleSeam(a, buf) {
      var s = cur, sm = s.seam;
      var wpre = sm.pre / s.rate, wpost = sm.post / s.rate, wbody = s.body / s.rate;
      var wx = Math.max(wpre + wpost, 0.03);    // a seam with no room still never clicks
      while (nextAt < a.currentTime + LOOKAHEAD) {
        var at = Math.max(nextAt, a.currentTime + 0.05 + wpre);
        var src = a.createBufferSource(), g = a.createGain();
        src.buffer = buf;
        if (s.rate !== 1) src.playbackRate.value = s.rate;
        bend(g.gain, at - wpre, wx, s.gain, true);
        bend(g.gain, at + wbody - wpre, wx, s.gain, false);
        src.connect(g); g.connect(master);
        src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} };
        src.start(at - wpre, s.from - sm.pre, sm.pre + s.body + sm.post);
        src.stop(at + wbody + wx + 0.1);
        voices.push({ src: src, gain: g });
        if (voices.length > 6) voices.shift();
        if (!origin) { var lead = gridLead(s); if (lead !== null) origin = at + lead; }
        nextAt = at + wbody;
      }
    }
    /* Top the schedule up, resolving the section asked for now that the buffer
       is there to resolve it against. Called on the look-ahead timer, and
       straight away whenever something changes the section. */
    function pump() {
      var a = Sound.ctx(); if (!a || !playing) return;
      var track = trackOf(want), buf = Sound.buffer(track);
      if (!buf) {
        Sound.load(track);
        if (++waited > TAG_AFTER) startTag(ASSETS.sounds[track]);
        return;
      }
      waited = 0;
      if (!cur) cur = resolve(want, buf.duration);
      if (!nextAt) nextAt = a.currentTime + 0.08;
      hear(track);
      schedule(a, buf);
    }
    /* The passes now come from `track`: the bed they used to come from is
       let go once its last pass has faded out — unless it is asked for again
       in the meantime, or it is the plain `music` everything else shares. */
    function hear(track) {
      if (heard === track) return;
      var old = heard;
      heard = track;
      if (old) setTimeout(function () { if (heard !== old && trackOf(want) !== old) Sound.drop(old); },
                          (fade + LOOKAHEAD + 1) * 1000);
    }
    /* Last resort: the browser's own loop, seam included. Only used when
       decodeAudioData never came back (some WebViews refuse long data URIs).
       A section is honoured as far as an <audio> element can — the entry
       point, the rate and the level — but the loop is the whole file: there is
       no way to wrap an element on a window of it. */
    function startTag(src) {
      if (tag) return;
      var s = want || cutOf() || {};
      try {
        tag = new Audio(src);
        tag.loop = true;
        tag.volume = clamp(level * (s.gain == null ? 1 : s.gain), 0, 1);
        if (s.rate > 0) tag.playbackRate = s.rate;
        if (s.from > 0) { try { tag.currentTime = s.from; } catch (e) {} }
        tag.play();
      } catch (e) {}
    }
    function begin() {
      var src = ASSETS.sounds[trackOf(want)];
      if (!src || playing || muted) return;
      var a = Sound.unlock();                   // context + kicks the decode off
      if (!a) return;
      cfg();
      playing = true; nextAt = 0; waited = 0; origin = 0; cur = null;
      master = a.createGain();
      master.gain.value = level;
      master.connect(a.destination);
      pump();                     // already decoded (a replay): start at once
      timer = setInterval(pump, TICK_MS);
    }
    /* Three ways in, one behaviour:

         arm(section)     the bed's section from now on, nothing audible yet
         start()          make whatever is armed play — the motor's own call,
                          once per round, and it is a no-op mid-bed
         play(section)    both: switch the running bed to this section

       `arm` is what keeps the order of a round's wiring honest. The bootstrap
       arms the round's default (CONFIG.music.round) BEFORE Game.reset(), so a
       game that picks its own stretch there simply wins, and nothing was
       scheduled in between for the switch to fade out. Asking for the section
       already in force does nothing at all, so a game may call play() on every
       reset() without ever restarting its own music.

       The one exception is a section the ROUND IS WRITTEN ON, which says so
       with `top: true` (chainring's stage: its rings are dealt against that
       stretch of the song and its clock is the stretch's length). start() —
       the motor's call, once per round — plays such a section from its top
       even when it is already the bed, so a replay of the same level opens
       on the same bar as the first run. play() never does: it is the call a
       game may repeat. */
    function arm(o) { want = o || null; }
    function apply(top) {
      if (!playing) { begin(); return; }
      var a = Sound.ctx(), buf = Sound.buffer(trackOf(want));
      if (!a) { cur = null; nextAt = 0; return; }
      if (!buf) {                               // a bed still decoding: let the old one go
        if (cur) fadeOut(a, cur.fade);
        cur = null; nextAt = 0; origin = 0; waited = 0;
        Sound.load(trackOf(want));
        return;                                 // pump starts it once it is there
      }
      var next = resolve(want, buf.duration);
      var again = same(cur, next);
      if (again && !(top && want && want.top)) return;
      cur = next;
      // The same stretch from its top is a cut, not a crossfade into itself.
      fadeOut(a, again ? Math.min(next.fade, 0.3) : next.fade);
      nextAt = 0;                               // the new section starts now
      origin = 0;                               // and its grid with it
      pump();
    }
    function start(o) { if (o) arm(o); apply(true); }
    function play(o) { arm(o); apply(false); }
    // Let go of every pass in flight over `secs`, leaving the master alone.
    function fadeOut(a, secs) {
      var t = a.currentTime, dying = voices;
      voices = [];
      for (var i = 0; i < dying.length; i++) {
        var g = dying[i].gain, src = dying[i].src;
        try {
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(g.gain.value, t);
          g.gain.linearRampToValueAtTime(0.0001, t + secs);
          src.stop(t + secs + 0.05);
        } catch (e) {}
      }
    }
    function ramp(to, secs) {
      var a = Sound.ctx(); if (!a || !master) return;
      var t = a.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(Math.max(to, 0.0001), t + secs);
      if (tag) tag.volume = clamp(to * (cur ? cur.gain : 1), 0, 1);
    }
    /* Suspending the context freezes its clock, so every pass already queued
       stays exactly where it was and the loop resumes without a gap.        */
    function pause() {
      if (!playing) return;
      ramp(0, 0.25);
      if (tag) { try { tag.pause(); } catch (e) {} }
      setTimeout(function () {
        var a = Sound.ctx();
        if (a && playing && a.state === "running") a.suspend();
      }, 300);
    }
    function resume() {
      if (!playing) return;
      var a = Sound.ctx(); if (!a) return;
      if (a.state === "suspended") a.resume();
      if (tag) { try { tag.play(); } catch (e) {} }
      pump();                                   // top the schedule back up
      ramp(level, 0.6);
    }
    /* A dead stop, for the first-launch coach on a game played on the beat:
       the context is suspended at once (no fade), so the audio clock stops
       with the world and Beat finds the bed where it left it on the way back.
       `pause` fades first, and the fade is a third of a second of music the
       clock would have to catch up. */
    function hold(on) {
      var a = Sound.ctx();
      if (on) {
        if (a && a.state === "running") a.suspend();
        if (tag) { try { tag.pause(); } catch (e) {} }
      } else {
        if (a && a.state === "suspended") a.resume();
        if (tag && playing) { try { tag.play(); } catch (e) {} }
      }
    }
    // Duck under a moment that needs the foreground (0..1 of the base level).
    function duck(factor, secs) { ramp(level * clamp(factor, 0, 1), secs == null ? 0.4 : secs); }
    function stop(secs) {
      if (!playing) return;
      var out = secs == null ? fade : secs;
      ramp(0, out);
      clearInterval(timer); timer = null; playing = false; origin = 0; cur = null; heard = null;
      var dying = voices, dyingTag = tag;
      voices = []; tag = null;
      setTimeout(function () {
        for (var i = 0; i < dying.length; i++) { try { dying[i].src.stop(); } catch (e) {} }
        if (dyingTag) { try { dyingTag.pause(); } catch (e) {} }
      }, out * 1000 + 100);
    }
    /* Unlike the sfx switch this one has work to do in both directions: a bed
       already scheduled has to be torn down, and one turned back on has to be
       started again — the motor only calls start() when a round begins. The
       section asked for last is kept, so it comes back on the same bed. */
    function setMuted(v) {
      v = !!v;
      if (v === muted) return;
      muted = v;
      if (v) stop(0.25);
      else start();                       // no-op when the game ships no track
    }
    return {
      start: start, arm: arm, play: play, stop: stop, pause: pause, resume: resume, hold: hold, duck: duck,
      setMuted: setMuted, isMuted: function () { return muted; },
      unduck: function (secs) { ramp(level, secs == null ? 0.6 : secs); },
      isPlaying: function () { return playing; },
      // Decode a bed ahead of the section that will play it (a level chosen
      // on the map), so the round does not open on a decode.
      preload: function (track) { if (Sound.ctx()) Sound.load(track || KEY); },
      // Audio-clock time of the track's beat 0 (0 until a pass is scheduled).
      // Always 0 for a section that is not the whole file at speed: an offset
      // or a rate moves every beat, so there is no grid left to ride.
      beatOrigin: function () { return origin; }
    };
  })();

  /* --- Beat: the musical clock -------------------------------------------
     For a game whose action is written on the music. Declare the tempo of the
     track next to its mix in CONFIG.music:

        music: { volume: 0.10, fade: 2.0, bpm: 128, beatOffset: 0.43,
                 loopBeats: 64 }

     `bpm` is the tempo, `beatOffset` where the first beat sits inside the
     buffer (seconds — count the encoder's silence in), and `loopBeats` how many
     beats of the file the loop keeps: Music then wraps on exactly that many
     beats, so the grid survives the seam instead of shifting on every pass.
     Measure the three with a beat tracker (or by hand on the waveform) and
     check that loopBeats * 60 / bpm is a little shorter than the file.

     Beat turns that into a clock in beats and keeps it locked to the WebAudio
     clock that actually plays the track, so a mechanic written against it lands
     on the audible beat instead of drifting off it over a round:

        Beat.beats()          musical time in beats since the track's beat 0
        Beat.at(ms)           the same at a performance.now() timestamp — the
                              instant a finger landed (`p.t` of a pointer hook)
        Beat.next(div)        the next grid line, `div` slots per beat
        Beat.pulse(div)       1 on the grid line, falling to 0 before the next
        Beat.seconds(beats)   beats -> seconds, for windows and durations

     Two details make it usable in an ad:

     * It never waits for the music. The clock runs off `dt` from the first
       frame, so the game is on-beat even when the track never decodes — or when
       the creative is muted, which is the common case.
     * It corrects instead of snapping. The phase error against the audio clock
       is folded to the nearest beat and walked out at half a beat per second,
       so locking on (and coming back from a backgrounded tab) stays invisible
       and nothing already in flight jumps.

     IT IS THE CLOCK OF WHAT IS HEARD. `currentTime` is the audio the context
     is HANDING OVER, and a phone plays it some time later: 20 ms on one
     model, 150 on another, 250 through a wireless headset. A clock locked on
     `currentTime` therefore runs AHEAD of the music by that much — the ring
     lands, and the kick it was written on is heard afterwards, so a player
     tapping on what they hear is graded late by the phone's own delay, on
     some models past the widest window there is. The delay is read off the
     context (`outputLatency` + `baseLatency`, or the output timestamp where
     a browser has no `outputLatency`), smoothed, and taken out: beat N of
     this clock is the instant beat N leaves the speaker. `Beat.latency()`
     is that delay, in seconds, for a readout (`?perf=1` prints it).

     AND A TAP IS READ AT THE INSTANT IT WAS MADE. `beats()` is the clock as
     of the frame in progress; a finger lands between two frames, and its
     handler runs when the main thread lets it. `Beat.at(p.t)` carries the
     clock to the event's own timestamp, so the grade no longer depends on
     the frame rate or on how late the handler was.
     ---------------------------------------------------------------------- */
  var Beat = (function () {
    var period = 0;             // seconds per beat, 0 = the game is not on a grid
    var t = 0;                  // musical time, in seconds
    var locked = false;         // riding the audio clock rather than dt
    var lat = -1;               // output latency, seconds, smoothed (-1: not read yet)
    var mark = 0;               // performance.now() of the frame `t` stands at
    function reset() {
      var m = CONFIG.music || {};
      period = m.bpm > 0 ? 60 / m.bpm : 0;
      t = 0; locked = false; mark = 0;
    }
    /* How long after `currentTime` a sample is heard. Chrome and Firefox say
       it (`outputLatency`, the device's own report, a wireless route
       included as far as the system knows it); where that is missing the
       output timestamp says which sample is at the speaker now. Never
       trusted past half a second: a wrong report must not be able to move
       the game by more than a beat. */
    function outputDelay(a) {
      var l = a.outputLatency;
      if (!(l > 0) && a.getOutputTimestamp) {
        try {
          var ts = a.getOutputTimestamp();
          if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
            l = a.currentTime - (ts.contextTime + (performance.now() - ts.performanceTime) / 1000);
          }
        } catch (e) {}
      } else if (l > 0 && a.baseLatency > 0) l += a.baseLatency;
      if (!(l > 0)) l = a.baseLatency > 0 ? a.baseLatency : 0;
      return clamp(l, 0, 0.5);
    }
    function update(dt) {
      if (!period) return;
      t += dt;
      mark = performance.now();
      var a = Sound.ctx(), o = Music.beatOrigin();
      if (!o || !a || a.state !== "running") { locked = false; return; }
      // The report wobbles from one read to the next: half a second of smoothing.
      var l = outputDelay(a);
      lat = lat < 0 ? l : lat + (l - lat) * Math.min(1, dt * 2);
      var err = (a.currentTime - lat - o) - t;
      err -= Math.round(err / period) * period;   // nearest beat: phase, not count
      t += clamp(err, -period * 0.5 * dt, period * 0.5 * dt);
      locked = true;
    }
    function beats() { return period ? t / period : 0; }
    /* The clock at a performance.now() timestamp near the frame in progress.
       A clock that is not being advanced — the entrance (no `mark` yet), a
       paused loop, the first instant after a pause — is not carried
       anywhere; a long frame is (up to a fifth of a second either way),
       since a late handler is the very case this is for. */
    function at(ms) {
      if (!period) return 0;
      if (!(ms > 0) || !mark || !Loop.live() || performance.now() - mark > 400) return t / period;
      return (t + clamp((ms - mark) / 1000, -0.2, 0.2) * Loop.rate()) / period;
    }
    return {
      reset: reset, update: update, beats: beats, at: at,
      latency: function () { return lat > 0 ? lat : 0; },
      on:      function () { return period > 0; },
      locked:  function () { return locked; },
      period:  function () { return period; },
      seconds: function (b) { return b * period; },
      // Next grid line, `div` slots per beat (1 = beat, 2 = eighth, 4 = 16th).
      next: function (div) {
        var d = div || 1;
        return Math.ceil(beats() * d + 1e-6) / d;
      },
      // 1 the instant a grid line passes, 0 just before the next one.
      pulse: function (div) {
        var d = div || 1, b = beats() * d;
        return 1 - (b - Math.floor(b));
      }
    };
  })();

  /* --- Storage / random ---------------------------------------------------
     Store is localStorage with an in-memory map behind it. On our own origin
     the map is only a mirror; inside a sandboxed iframe (itch, a portal) a
     browser that blocks third-party storage makes localStorage *throw*, and
     without the map `set` would swallow the error and the very next `get`
     would hand back the default — a best score would not survive even the
     current session, and every retention number measured there would be
     false. The map turns that into session-scoped persistence. */
  var Store = (function () {
    var mem = {};

    /* ONE BEST SCORE PER GAME. The split site build serves the thirteen from
       ONE origin (/games/<slug>/), so the bare "bestScore" key every game
       writes was shared by all of them — a high score in vipera showed up in
       slipdeck. The key is renamed here rather than in thirteen games: a game
       that knows its slug (CONFIG.slug, injected by the web build) reads and
       writes "best:<slug>" wherever it asks for "bestScore", and section 6
       needs no edit. A playable is alone in its own origin and keeps the bare
       key. "webLang" and "webSettings" stay shared on purpose: one language
       and one sound choice for the whole site. */
    function real(k) {
      return (k === "bestScore" && CONFIG.slug) ? "best:" + CONFIG.slug : k;
    }

    function get(k, d) {
      k = real(k);
      try {
        var v = localStorage.getItem(k);
        if (v !== null) return JSON.parse(v);
      } catch (e) {}
      return mem.hasOwnProperty(k) ? mem[k] : d;
    }
    function set(k, v) {
      k = real(k);
      mem[k] = v;                                   // always, so a blocked write still holds
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
    }
    /* Dropping a key is not the same as setting it to a default: a rename has
       to leave nothing behind, or the old name keeps being adopted by whoever
       reads it next. */
    function del(k) {
      k = real(k);
      delete mem[k];
      try { localStorage.removeItem(k); } catch (e) {}
    }

    /* The rename, once. Whichever game is opened first adopts what the shared
       key held; the key is then dropped so it cannot hand the other twelve a
       score they never made. */
    (function migrate() {
      if (!CONFIG.slug) return;
      var old = null;
      try { old = localStorage.getItem("bestScore"); } catch (e) {}
      if (old === null) return;
      try {
        if (localStorage.getItem(real("bestScore")) === null) set("bestScore", JSON.parse(old));
        localStorage.removeItem("bestScore");
      } catch (e) {}
    })();

    return { get: get, set: set, del: del };
  })();

  /* --- Desk: a device played with a mouse ---------------------------------

     A desk is a device whose main pointer hovers and is precise —
     `(hover: hover) and (pointer: fine)`, followed live; `?desk=1` / `?desk=0`
     forces it for a bench. Two things follow from it, and both live here so
     every screen agrees:

       - the how-to-play stage acts keys or a mouse cursor instead of a finger
         (packages/shell, Demo), switched by the class `is-desk` on <html>;
       - THE VERB. A desk has no "tap": every word the player reads says
         "click" there instead — Tap to play, Tap to close, "Tape en rythme",
         "Touche un cadenas". `words` rewrites a finished string, in either
         language, and `Lang.t` runs it on everything it hands back, so a game
         writes "Tap" once and is right on both devices. Markup is stepped over
         (a class named `w-tap` stays one). In French only the IMPERATIVE is a
         tap — "Touche un cadenas" becomes "Clique sur un cadenas", while "une
         bille touche un anneau" is left alone — which is why the French rule
         reads the start of the sentence rather than the word. */
  var Desk = (function () {
    var m = /[?&]desk=([01])/.exec(location.search);
    var forced = m ? m[1] === "1" : null;
    var mq = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
    var cache = {};

    function on() { return forced !== null ? forced : !!(mq && mq.matches); }
    function watch(fn) {
      if (!mq) return;
      if (mq.addEventListener) mq.addEventListener("change", fn);
      else if (mq.addListener) mq.addListener(fn);
    }

    // `word` in the case of `first`, the letter it replaces
    function cased(first, word) {
      return first === first.toUpperCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
    }
    var L = "A-Za-zÀ-ÖØ-öø-ÿ";
    function rx(body, tail) { return new RegExp("(^|[^" + L + "])" + body + "(?![" + L + (tail || "") + "])", "g"); }

    var EN = rx("([Tt])ap(s|ped|ping)?");
    var EN_SUFFIX = { "": "", s: "s", ped: "ed", ping: "ing" };
    function en(t) {
      return t.replace(EN, function (all, pre, f, suf) { return pre + cased(f, "click") + EN_SUFFIX[suf || ""]; });
    }

    var FR_EN_UNE = rx("([Tt])ouche-en une");
    var FR_PRON   = rx("([Tt])(?:ouche|ape)-(?:le|la|les)");
    var FR_NEG    = rx("([Nn])e touche pas");
    var FR_TAPE   = rx("([Tt])ape", "-");
    var FR_TAPS   = rx("([Tt])aps");
    var FR_TAP    = rx("([Tt])ap");
    var FR_TOUCHE = rx("([Tt])ouche", "-");
    // what "Clique" needs a "sur" in front of: an object, never a place or a "pour"
    var OBJ = /^(?:(?:un|une|le|la|les|des|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|chaque|celui|celle|ceux|celles)(?![A-Za-zÀ-ÿ])|l['’]|n['’]importe (?:quel|quelle|quels|quelles|qui|lequel|laquelle)(?![A-Za-zÀ-ÿ]))/;
    var carry = false;                 // a "sur" owed to the next run of text
    function fr(t, prev, next) {
      t = t.replace(FR_EN_UNE, function (a, p, f) { return p + cased(f, "clique") + " sur l'une d'elles"; })
           .replace(FR_PRON,   function (a, p, f) { return p + cased(f, "clique") + " dessus"; })
           .replace(FR_NEG,    function (a, p, f) { return p + f + "e clique pas"; })
           .replace(FR_TAPE,   function (a, p, f) { return p + cased(f, "clique"); })
           .replace(FR_TAPS,   function (a, p, f) { return p + cased(f, "clics"); })
           .replace(FR_TAP,    function (a, p, f) { return p + cased(f, "clic"); });
      // "Touche", the imperative: only where a sentence starts
      var out = "", last = 0, k, at, before, rest, again;
      FR_TOUCHE.lastIndex = 0;
      while ((k = FR_TOUCHE.exec(t))) {
        at = k.index + k[1].length;
        before = (prev + out + t.slice(last, at)).replace(/\s+$/, "");
        if (before && !/[.:;!?…—(«]$/.test(before)) continue;
        rest = t.slice(at + 6);
        again = /^ de nouveau /.test(rest);
        out += t.slice(last, at) + cased(k[2], "clique");
        if (again && OBJ.test(rest.slice(12))) { out += " de nouveau sur"; last = at + 17; }
        else if (!again && rest && OBJ.test(rest.slice(1))) { out += " sur"; last = at + 6; }
        // the verb closes a run of markup ("<b>Touche</b> une salle"): the
        // "sur" goes outside it, at the start of the next run
        else if (!rest && OBJ.test(next.replace(/^\s+/, ""))) { carry = true; last = at + 6; }
        else last = at + 6;
      }
      return out + t.slice(last);
    }

    /* A finished string, rewritten for a desk. `lang` defaults to the one
       Lang is set to. Off a desk, or with nothing to rewrite, it is the
       string itself. */
    function words(s, lang) {
      if (typeof s !== "string" || !on() || !/[Tt]ap|ouche/.test(s)) return s;
      lang = lang || Lang.code();
      var id = lang + "|" + s;
      if (cache.hasOwnProperty(id)) return cache[id];
      var parts = s.split(/(<[^>]*>)/), prev = "", i, j, next;
      carry = false;
      for (i = 0; i < parts.length; i += 2) {
        if (lang === "fr") {
          if (carry) { parts[i] = " sur" + parts[i]; carry = false; }
          for (next = "", j = i + 2; j < parts.length; j += 2) next += parts[j];
          parts[i] = fr(parts[i], prev, next);
        } else parts[i] = en(parts[i]);
        prev += parts[i];
      }
      return (cache[id] = parts.join(""));
    }

    /* A table of strings per language — `{ en: {...}, fr: {...} }`, the
       shape every layer of the web shell keeps its words in — rewritten in
       place, once, where it is defined. */
    function table(t) {
      if (!on() || !t) return t;
      function walk(o, lang) {
        for (var k in o) {
          if (!o.hasOwnProperty(k)) continue;
          if (typeof o[k] === "string") o[k] = words(o[k], lang);
          else if (o[k] && typeof o[k] === "object") walk(o[k], lang);
        }
      }
      for (var lang in t) if (t.hasOwnProperty(lang) && t[lang] && typeof t[lang] === "object") walk(t[lang], lang);
      return t;
    }

    return { on: on, watch: watch, words: words, table: table };
  })();

  /* --- Lang: the one place a word is translated --------------------------

     A game is WRITTEN in English — `CONFIG.copy`, every `Pop.show` word, every
     HUD label, every end-screen row — and its French is a DICTIONARY in its
     manifest (`web.copy.<lang>.strings`), keyed by the English string itself.
     No game invents a key, and a missing entry falls back to the English
     rather than to an empty box.

     `Lang.t` is applied where the motor WRITES the word (Pop, the HUD, the end
     screen, CONFIG.copy), so a game needs no change for the whole of what it
     says to switch language. The one exception is a word a game BUILDS —
     `"x" + mult + " STREAK"` reaches the motor already assembled and no
     dictionary can match it — and there the game wraps its own literal:
     `Lang.t(" STREAK")`. It is evaluated at the call site, every round, which
     is what makes the switch live.

     Nothing is set on a playable: no `CONFIG.web`, no dictionary, `t` is the
     identity, and an ad creative ships in one language as it always has. */
  var Lang = (function () {
    var code = "en", dict = null;

    // `code` is informative; the dictionary is what translates.
    function set(c, d) {
      code = c || "en";
      dict = (d && typeof d === "object") ? d : null;
    }

    /* Anything that is not a string is handed back untouched: the HUD's own
       value is a number more often than not, and a game should never have to
       ask whether a slot holds a word before it fills it. On a desk the word
       then says "click" where it said "tap" (Desk, above). */
    function t(s) {
      if (typeof s !== "string") return s;
      var v = dict ? dict[s] : null;
      return Desk.words(typeof v === "string" ? v : s, code);
    }

    return { set: set, t: t, code: function () { return code; } };
  })();

  /* --- upper: the one way a word is set in capitals -----------------------

     Every string in this repo is WRITTEN in normal case — a lowercase
     sentence with a capital on its first letter and on a proper noun ("Best
     score", "Time's up!", "Chain x"). Capitals are a LOOK, not a spelling, so
     the screens that want them ask for them here: the HUD, the callouts, the
     buttons and the end screen pass what they write through `upper`, and the
     copy desk shows a game's words the way a human would proofread them
     rather than the way a title screen shouts them.

     Two things it does that `toUpperCase` does not.

     ACCENTS COME OFF. A capital carries no accent in this house — "Déjà" is
     "DEJA", "Ça mélange" is "CA MELANGE" — because the display faces the games
     use are drawn for capitals without diacritics, and an accent on a 96px
     Impact collides with the line above it. Folding happens after the case
     change, so only the uppercase forms need a table.

     A UNIT GLUED TO A NUMBER KEEPS ITS CASE. "Chain x" + 3 is "CHAIN x3", not
     "CHAIN X3"; "1.2s per hop" is "1.2s PER HOP". A run of lowercase letters
     touching a digit is a multiplier or a unit, never a word, and a game
     assembles those by concatenation — which is why the rule is applied here,
     on the finished string, rather than left to each call site.

     Markup is stepped over: a tag, an entity and a `{placeholder}` are copied
     as they are, so a class name cannot be shouted into a different class and
     a token cannot be shouted out of the one `fill` will look for. */
  var upper = (function () {
    // Uppercase letters an accent has to come off, and what they become.
    var FROM = "ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŸ";
    var TO   = "AAAAAACEEEEIIIINOOOOOOUUUUYY";
    // The ligatures, which fold to two letters instead of one.
    var PAIR = { "Æ": "AE", "Œ": "OE", "ß": "SS" };
    /* A tag, an entity, or a {placeholder}: copied through untouched. The
       placeholder is in here for the same reason a class name is — "Day {n}"
       shouted to "DAY {N}" is a token `fill` no longer recognises, and the
       screen then prints the braces. It cost a strip of the daily road reading
       "J{N}" seven times over to find. */
    var SKIP = /(<[^>]*>|&[a-zA-Z0-9#]+;|\{\w+\})/;
    // A word: ASCII plus the Latin-1 lowercase letters and the oe ligature.
    var WORD = /[a-zß-öø-ÿœ]+/g;
    function digit(c) { return c >= "0" && c <= "9"; }

    function shout(seg) {
      return seg.replace(WORD, function (run, at) {
        var before = at > 0 ? seg.charAt(at - 1) : "";
        var after = seg.charAt(at + run.length);
        if (digit(before) || digit(after)) return run;   // a unit or a multiplier
        return run.toUpperCase();
      });
    }

    function fold(seg) {
      var out = "", i, c, k;
      for (i = 0; i < seg.length; i++) {
        c = seg.charAt(i);
        if (PAIR[c]) { out += PAIR[c]; continue; }
        k = FROM.indexOf(c);
        out += k < 0 ? c : TO.charAt(k);
      }
      return out;
    }

    /* Anything that is not a string is handed back untouched: a HUD slot holds
       a number more often than a word, and no caller should have to ask. */
    return function (s) {
      if (typeof s !== "string") return s;
      var parts = s.split(SKIP), i;
      for (i = 0; i < parts.length; i += 2) parts[i] = fold(shout(parts[i]));
      return parts.join("");
    };
  })();

  var Rand = {
    range: function (a, b) { return a + Math.random() * (b - a); },
    int:   function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick:  function (arr)  { return arr[Math.floor(Math.random() * arr.length)]; },
    chance:function (p)    { return Math.random() < p; }
  };

  // --- Image preloader ----------------------------------------------------
  /* Two registries load here, and only one of them is published.

     ASSETS.images is the game's own — sprites, logos, the Lucide icons — and
     lands in `Images[key]` for the game to draw.

     CONFIG.art is the painted artwork the builder injects out of assets/image/embed/
     (see tools/lab/encode-art.mjs). Nothing draws it on the canvas: the shell
     hands it to an <img> and to a CSS background, so the browser is the one
     that needs it, not the game. It is decoded here all the same, because the
     loading screen is the only moment where waiting for it is free — the
     logotype IS the intro's headline, and a 35 KB WebP that decodes after the
     screen is up shows as a blank where the title goes.

     It lands in `ArtImages`, not in `Images`: those keys belong to the game,
     and a picture called `title` must never collide with a sprite called
     `title`. A game that wants to DRAW one of its own art files on the canvas
     reads it from there — `games/slipdeck` paints `ArtImages.cardKing` into the
     middle of a court card. */
  var Images = {};
  var ArtImages = {};
  function preloadImages(done) {
    var keys = Object.keys(ASSETS.images);
    /* `CONFIG.artLazy` (a RegExp over the camel keys) is art the page only
       ever hands to an <img>, in numbers no loading screen should wait on —
       games/stratideck's 180 portraits. It stays in CONFIG.art, unloaded
       until a screen asks for it; it is simply never in `ArtImages`. */
    var lazy = CONFIG.artLazy || null;
    /* `CONFIG.artLate` (a RegExp too) is art no FIRST screen shows — a
       collection's stickers — and that should still be warm by the time a
       screen asks for it: the loading screen does not wait on it, and it is
       fetched as soon as that screen is done. It reaches `ArtImages` once
       it has loaded, each file on its own; it is meant for what the
       page hands to an <img>. games/triverse is the first user. */
    var late = CONFIG.artLate || null;
    var after = [];
    var art = CONFIG.art ? Object.keys(CONFIG.art).filter(function (k) {
      if (lazy && lazy.test(k)) return false;
      if (late && late.test(k)) { after.push(k); return false; }
      return true;
    }) : [];
    var left = keys.length + art.length;
    /* A PICTURE IS PUBLISHED ONCE IT HAS LOADED, never while it loads. An
       image knows its size as soon as its header is in, long before it can
       be drawn, and `drawImage` of one still loading draws NOTHING, without
       an error. A resize during the loading screen calls `Game.onResize()`,
       and a game that bakes its sprites there from `ArtImages.x` — guarded
       by `img.width`, as they all are — baked blank canvases, keyed "art
       decoded", so nothing ever baked them again: radiam's beads, bouncetry's
       bricks, gone for the session. Until its load a key is simply absent,
       which is the state every game already meets at boot (the first
       `fitCanvas` runs before this function) and rebuilds from on `reset()`
       — and `relayout` holds `Game.onResize()` back while this runs, so a
       game never sees half of its art. A file that failed is published too,
       as before: its width is 0. */
    function load(map, k, src, then) {
      var img = new Image();
      map[k] = null;                       // the key keeps its place in the list
      img.onload = img.onerror = function () {
        img.onload = img.onerror = null;
        map[k] = img;
        if (then) then();
      };
      img.src = src;
    }
    function finish() {
      preloading = false;
      if (resizeOwed) { resizeOwed = false; relayout(); }
      done();
      after.forEach(function (k) { load(ArtImages, k, CONFIG.art[k]); });
    }
    if (left === 0) return finish();
    preloading = true;
    function tick() { if (--left === 0) finish(); }
    keys.forEach(function (k) { load(Images, k, ASSETS.images[k], tick); });
    art.forEach(function (k) { load(ArtImages, k, CONFIG.art[k], tick); });
  }

  /* --- Icons: embedded SVGs, tinted and cached --------------------------
     Pictograms come from the repo's Lucide pack (assets/motor/lucide/), encoded per
     game with tools/lab/embed-icon.mjs and listed in ASSETS.images under an "ico"
     key. They are authored white, because an <img> has no `currentColor` to
     resolve, so every draw goes through here: the icon is rasterized once per
     size+colour into an offscreen canvas (a "source-in" fill turns the white
     artwork into a mask) and blitted afterwards. Never drawImage the raw SVG.

       Icon.draw(ctx, "icoBomb", cx, cy, 26, "#2a1400");   // centred + tinted
       var cv = Icon.get("icoBomb", 26, "#ffffff");        // the canvas itself

     Icons load with the rest of ASSETS.images, i.e. before the intro shows, so
     a sprite built in Game.reset() always finds them decoded. */
  var Icon = (function () {
    var cache = {};
    function get(key, size, color) {
      var id = key + "|" + size + "|" + color, img = Images[key], cv, x;
      if (cache[id]) return cache[id];
      if (!img || !img.complete || !img.naturalWidth) return null;
      cv = document.createElement("canvas");
      cv.width = cv.height = Math.max(1, Math.round(size));
      x = cv.getContext("2d");
      x.drawImage(img, 0, 0, cv.width, cv.height);
      x.globalCompositeOperation = "source-in";       // keep the artwork's alpha
      x.fillStyle = color || "#ffffff";
      x.fillRect(0, 0, cv.width, cv.height);
      cache[id] = cv;
      return cv;
    }
    function draw(c, key, cx, cy, size, color) {
      var cv = get(key, size, color);
      if (cv) c.drawImage(cv, cx - size / 2, cy - size / 2, size, size);
      return !!cv;
    }
    return { get: get, draw: draw, clear: function () { cache = {}; } };
  })();

  // --- Colour helper: "#rrggbb" -> "rgba(r,g,b,a)" ------------------------
  function rgba(hex, a) {
    var h = String(hex).replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  /* --- freeCanvas: give a baked canvas's pixels back NOW -----------------
     A cached canvas a game replaces (a backdrop rebuilt for a new band, a
     sprite set rebuilt on a resize) is garbage, but its backing store — and
     on a phone the GPU texture behind it — lives until a major GC, which
     lands mid-round, rounds later, as a hitch. Zeroing the size frees the
     pixels at once and leaves an empty husk the collector sweeps for free.
     Call it on the canvas being REPLACED, never on one still drawn. Returns
     null, so `bg = freeCanvas(bg);` reads as what it does.
     -------------------------------------------------------------------- */
  function freeCanvas(cv) {
    if (cv && cv.getContext) { cv.width = 0; cv.height = 0; }
    return null;
  }

  /* --- Fx: the shared canvas juice layer --------------------------------
     Particles, expanding rings, floating world-space text, screen shake,
     colour flash and hit-stop — the things every playable needs and no game
     should re-implement. The engine drives it:
        update: Fx.update(dt)
        render: Fx.begin() -> Game.render() -> Fx.render() -> Fx.end() -> Fx.post()
     so a game only draws its world and calls the spawners.
     -------------------------------------------------------------------- */
  var Fx = (function () {
    var MAX_PARTICLES = 260;
    var parts = [], rings = [];
    var shakeMag = 0, shakeT = 0, shakeDur = 1;
    var flashCol = "#ffffff", flashA = 0, flashDecay = 1.8;
    var freezeT = 0;

    function reset() {
      parts.length = 0; rings.length = 0;
      shakeMag = 0; shakeT = 0; flashA = 0; freezeT = 0;
    }

    // A burst of dots. opt: {color, count, speed, size, life, grav, spread}
    function burst(x, y, opt) {
      opt = opt || {};
      var n = opt.count || 10;
      if (parts.length + n > MAX_PARTICLES) n = Math.max(0, MAX_PARTICLES - parts.length);
      var color = opt.color || "#ffffff", sp = opt.speed || 320, grav = opt.grav == null ? 0 : opt.grav;
      var base = opt.angle == null ? null : opt.angle, spread = opt.spread == null ? Math.PI * 2 : opt.spread;
      for (var i = 0; i < n; i++) {
        var a = base == null ? Rand.range(0, Math.PI * 2) : base + Rand.range(-spread / 2, spread / 2);
        var s = sp * Rand.range(0.45, 1.15);
        parts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: grav,
          life: (opt.life || 0.5) * Rand.range(0.7, 1.2), max: (opt.life || 0.5) * 1.2,
          r: (opt.size || 5) * Rand.range(0.6, 1.2),
          color: color instanceof Array ? Rand.pick(color) : color
        });
      }
    }

    // An expanding ring. opt: {from, to, color, width, life}
    function ring(x, y, opt) {
      opt = opt || {};
      rings.push({ x: x, y: y, r: opt.from || 10, max: opt.to || 140,
        color: opt.color || "#ffffff", width: opt.width || 4,
        life: opt.life || 0.4, maxLife: opt.life || 0.4 });
    }

    /* There is no Fx.text: the words a game writes all live in `Pop` —
       `Pop.show` for the beat, `Pop.text` for the floating number — so a game
       has one notification system, not two. Pop draws its canvas half inside
       this module's render pass (see bootstrap.js), which is why the number
       still rides the shake. */

    function shake(mag, dur) {
      var cur = shakeT > 0 ? shakeMag * (shakeT / shakeDur) : 0;
      if (mag > cur) { shakeMag = mag; shakeT = dur || 0.3; shakeDur = dur || 0.3; }
    }
    function flash(color, a, decay) {
      flashCol = color || "#ffffff";
      flashA = Math.max(flashA, a == null ? 0.3 : a);
      flashDecay = decay || 1.8;
    }
    // Hit-stop: freeze the simulation for a beat so an impact lands harder.
    function freeze(t) { freezeT = Math.max(freezeT, t); }
    function frozen(dt) { if (freezeT > 0) { freezeT -= dt; return true; } return false; }

    function update(dt) {
      var i;
      for (i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
        p.vx *= 0.98; p.life -= dt;
        if (p.life <= 0) parts.splice(i, 1);
      }
      for (i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
      if (shakeT > 0) shakeT -= dt;
      if (flashA > 0) flashA = Math.max(0, flashA - dt * flashDecay);
    }

    function begin() {
      ctx.save();
      if (shakeT > 0) {
        var s = shakeMag * (shakeT / shakeDur);
        ctx.translate(Rand.range(-s, s), Rand.range(-s, s));
      }
    }
    function end() { ctx.restore(); }

    function render() {
      var i;
      // rings
      for (i = 0; i < rings.length; i++) {
        var rg = rings[i], t = rg.life / rg.maxLife;
        ctx.globalAlpha = t * 0.75;
        ctx.strokeStyle = rg.color; ctx.lineWidth = rg.width * t;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + (rg.max - rg.r) * (1 - t), 0, Math.PI * 2); ctx.stroke();
      }
      // particles
      for (i = 0; i < parts.length; i++) {
        var p = parts[i];
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Full-frame flash, drawn outside the shake transform.
    function post() {
      if (flashA <= 0) return;
      ctx.globalAlpha = clamp(flashA, 0, 0.85);
      ctx.fillStyle = flashCol;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalAlpha = 1;
    }

    return { reset: reset, burst: burst, ring: ring, shake: shake,
             flash: flash, freeze: freeze, frozen: frozen,
             update: update, begin: begin, end: end, render: render, post: post };
  })();

  /* --- Enter — the round's entrance ---------------------------------------

     A round used to cut from the intro (or the menu) straight into a world
     already standing and already moving. Now it ASSEMBLES: the ground is
     there first, then every element of the world arrives one after the
     other, quickly, falling from the glass onto the scene — drawn big and
     transparent, shrinking onto its own place with a small thud — and the
     HUD drops in last. The ground stands ALONE for a full second first, so
     the painted scene is seen for itself before anything covers it; the
     whole entrance is then 1.8 to 3.6 s, and a tap skips it.

     The game says what an element is, and nothing else:

         if (Enter.begin(x, y)) { ...draw the element...; Enter.end(); }

     (x, y) is the point the element lands on — its centre, in design px —
     and the element's arrival slot is its ORDER in the frame: whatever
     render() opens first lands first. Anything drawn outside a begin / end
     is the ground, and is on screen from the first frame. A begin that
     returns false is an element that has not arrived yet: skip it, and do
     not call end(). Outside the entrance begin() returns true and costs
     nothing, so the calls stay in render() for good. Elements may nest (a
     board, then the pieces on it): a child composes with its parent and
     takes a later slot.

         Enter.begin(x, y, { last: true })

     takes no slot in the order: it lands AFTER every other element, in one
     piece, closing the entrance — for the one thing the round is about and
     that must be read whole, like echomaze's labyrinth, which is on screen
     to be memorised.

         Enter.begin(x, y, { rank: 2 })

     moves the element in the ORDER without moving it in the PAINT: the
     slots go to the elements sorted by rank (default 0), in open order
     inside one rank. It is how a game lands what it paints last before what
     it paints first — gearball's gears (rank 0) over its track (1), then the
     machinery behind both (2). A nested child keeps its own rank.

     The slots are spread over the COUNT of elements, not one per beat: six
     arrive a beat apart, sixty cascade in over the same second and a half.
     The count is the last frame's, which is exact because the world is held
     while the entrance plays: the bootstrap runs neither Game.update, nor
     the round clock, nor the beat clock, and routes no input to the game.
     The music starts when the world has landed (`done`), so a game on the
     beat is on it from its first real frame.

     The fade rides on `ctx.globalAlpha`. Games write it all the time — and
     write 1 to "reset" it, which would pop an element to full opacity — so
     for the length of the entrance the context's own globalAlpha is shadowed
     by an accessor that scales whatever the game writes by the fade of the
     elements open around it, and reads it back unscaled. It is deleted the
     moment the entrance ends, so a round pays nothing for it.

     A word the round says while it assembles — a "Get ready" fired from
     reset() — waits for the landing (`later`, used by Pop.show and
     Notify.say), so it reads over a finished scene rather than a half-built
     one.

     CONFIG.enter = false opts a game out: the round starts at once, and the
     landing's callback runs on the round's first update rather than inside
     start() — the bootstrap arms the round's bed AFTER calling start(), so
     running it there would start whatever section was armed before. */
  var Enter = (function () {
    var LEAD = 1.25;      // the ground alone: a full second once the screen
                          // in front of it (.screen, .25 s) has faded out
    var FLY = 0.5;        // one element's flight, glass to ground
    var STEP = 0.11;      // between two slots, while there are few of them
    var SPREAD = 1.3;     // ...and never more than this from first to last
    var FROM = 2.1;       // the scale an element starts its flight at
    var FADE = 0.35;      // share of the flight it takes to become opaque
    var AFTER = 0.3;      // a `last` element leaves this long after the last slot
    var on = false, t = 0, n = 0, count = 0, k = 1, stack = [], done = null, queue = [];
    var pending = null;   // CONFIG.enter === false: the landing, run on the first update
    var lastNow = false, lastSeen = false;   // a `last` element this frame / ever
    var ranks = [], slotOf = null;            // this frame's ranks; last frame's slot per open index
    var alpha = null;     // the prototype's own globalAlpha accessor
    try { alpha = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ctx), "globalAlpha"); } catch (e) {}

    function spread() { return Math.min(SPREAD, Math.max(0, count - 1) * STEP); }
    function total() { return LEAD + spread() + (lastSeen ? AFTER : 0) + FLY; }
    function frameEl() { return $("frame"); }

    function shadowAlpha() {
      if (!alpha || !alpha.get || !alpha.set) return;
      try {
        Object.defineProperty(ctx, "globalAlpha", {
          configurable: true,
          get: function () { return alpha.get.call(ctx) / (k || 1); },
          set: function (v) {
            if (!(v >= 0 && v <= 1)) return;   // the native setter ignores these too
            alpha.set.call(ctx, v * k);
          }
        });
      } catch (e) {}
    }
    function unshadowAlpha() { try { delete ctx.globalAlpha; } catch (e) {} }

    function start(fn) {
      if (on) finish();
      pending = null;
      if (CONFIG.enter === false) { pending = fn || null; return; }
      on = true; t = 0; n = 0; count = 0; k = 1; stack.length = 0; done = fn || null; queue = [];
      ranks = []; slotOf = null;
      lastNow = lastSeen = false;
      shadowAlpha();
      var f = frameEl();
      if (f) { f.classList.remove("enter-go"); f.classList.add("enter-wait"); }
    }
    function finish() {
      if (!on) return;
      on = false; k = 1; stack.length = 0;
      unshadowAlpha();
      var f = frameEl();
      if (f) {
        f.classList.remove("enter-wait");
        void f.offsetWidth;                // restart the HUD's drop on a replay
        f.classList.add("enter-go");
      }
      var fn = done, q = queue; done = null; queue = [];
      if (fn) fn();
      for (var i = 0; i < q.length; i++) q[i]();
    }
    // The entrance is torn down with its round, without starting anything.
    function cancel() {
      pending = null;
      if (!on) return;
      done = null; queue = []; finish();
    }
    // Run fn once the world has landed; false (run it now) outside the entrance.
    function later(fn) {
      if (!on) return false;
      queue.push(fn);
      return true;
    }
    function update(dt) {
      if (pending) { var fn = pending; pending = null; fn(); }
      if (!on) return;
      t += dt;
      if (t >= total()) finish();
    }
    // Top of every render pass: last frame's count becomes the spread.
    function frame() {
      if (!on) return;
      count = Math.max(count, n);
      // last frame's elements, sorted by rank and open order: the slot each one lands in
      if (n) {
        var idx = [], i;
        for (i = 0; i < n; i++) idx.push(i);
        idx.sort(function (a, b) { return ((ranks[a] || 0) - (ranks[b] || 0)) || (a - b); });
        slotOf = [];
        for (i = 0; i < n; i++) slotOf[idx[i]] = i;
      }
      n = 0; ranks.length = 0;
      lastSeen = lastSeen || lastNow; lastNow = false;
      k = 1; stack.length = 0;             // an element left open is not carried over
    }
    function begin(x, y, opt) {
      if (!on) return true;
      var at;
      if (opt && opt.last) {
        lastNow = true;
        at = LEAD + spread() + AFTER;
      } else {
        var o = n++, N = Math.max(count, n), i = slotOf && slotOf[o] != null ? slotOf[o] : o;
        ranks[o] = (opt && opt.rank) || 0;
        at = LEAD + (N > 1 ? i / (N - 1) : 0) * spread();
      }
      var p = clamp((t - at) / FLY, 0, 1);
      if (p <= 0) return false;
      /* easeOutBack with a short overshoot: the element passes its own size
         by ~4 % — pressed into the ground — and settles back onto it. */
      var q = p - 1, e = 1 + 1.9 * q * q * q + 0.9 * q * q;
      var s = FROM + (1 - FROM) * e, a = clamp(p / FADE, 0, 1);
      ctx.save();
      stack.push(k);
      if (alpha && alpha.get) alpha.set.call(ctx, alpha.get.call(ctx) * a);
      k *= a;
      ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y);
      return true;
    }
    function end() {
      if (!on || !stack.length) return;
      ctx.restore();
      k = stack.pop();
    }
    return {
      start: start, skip: finish, cancel: cancel, update: update, frame: frame,
      begin: begin, end: end, later: later,
      active: function () { return on; }
    };
  })();

  // --- Confetti: end-screen celebration on its own canvas ----------------
  /* Two layers on the end screen: the confetti canvas BEHIND every word of
     it (template/page.html), and one in FRONT of them, made here, for what
     has to read over the stars — the glitter a star lands with and the rain
     a lost round gets. Both chosen in lab/end-screen.html. */
  var Confetti = (function () {
    var cvs = null, cx = null, fcv = null, fcx = null;
    var parts = [], running = false, last = 0;
    var COLORS = ["#00e5ff", "#ff2d95", "#ffd43b", "#39ff14", "#c86bff", "#ff6b35", "#ffffff"];
    function size(c) {
      var dpr = pixelRatio(view.scale);          // same rule as the game canvas
      c.width = Math.round(view.w * dpr); c.height = Math.round(view.h * dpr);
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function ensure() {
      /* the frame's height can move with the screen (a tall frame, a
         rotated tablet): a canvas sized for the old one is sized again */
      if (cvs) {
        if (cvs.height !== Math.round(view.h * pixelRatio(view.scale))) { size(cvs); if (fcv) size(fcv); }
        return true;
      }
      cvs = $("confetti"); if (!cvs) return false;
      cx = cvs.getContext("2d");
      size(cvs);
      return true;
    }
    function ensureFront() {
      if (fcv) return true;
      var host = $("screen-end");
      if (!host || !ensure()) return false;
      fcv = document.createElement("canvas");
      fcv.id = "eo-front"; fcv.className = "eo-fx";
      host.appendChild(fcv);
      fcx = fcv.getContext("2d");
      size(fcv);
      return true;
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05); last = now;
      cx.clearRect(0, 0, view.w, view.h);
      if (fcx) fcx.clearRect(0, 0, view.w, view.h);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.t += dt;
        if (p.t >= p.life || p.y > view.h + 40) { parts.splice(i, 1); continue; }
        draw(p.front ? fcx : cx, p);
      }
      if (parts.length) requestAnimationFrame(frame);
      else { running = false; clear(); }
    }
    function draw(c, p) {
      var u = p.t / p.life;
      c.save();
      if (p.k === "glit") {
        /* a four-point sparkle that swells and goes, added onto what is under it */
        var r = p.w * Math.sin(Math.PI * u);
        c.translate(p.x, p.y); c.rotate(u * 1.5);
        c.globalCompositeOperation = "lighter"; c.fillStyle = p.color;
        c.beginPath();
        for (var j = 0; j < 8; j++) {
          var a = j * Math.PI / 4, d = j % 2 ? r * 0.22 : r;
          c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        c.closePath(); c.fill();
      } else if (p.k === "rain") {
        c.strokeStyle = "rgba(170,195,255,.45)"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.vx * 0.02, p.y + p.vy * 0.02); c.stroke();
      } else {
        c.translate(p.x, p.y); c.rotate(p.rot);
        c.globalAlpha = clamp(p.life - p.t, 0, 1); c.fillStyle = p.color;
        c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      c.restore();
    }
    function go() {
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    }
    function add(p) {
      p.t = 0; p.rot = p.rot || 0; p.vr = p.vr || 0; p.vx = p.vx || 0; p.vy = p.vy || 0;
      parts.push(p);
    }
    /* `n` pieces thrown up, over the middle of the frame — or around a point,
       in design px, when one is given. */
    function burst(n, x, y) {
      if (!ensure()) return;
      for (var i = 0; i < n; i++) {
        add({
          x: x != null ? x + Rand.range(-250, 250) : view.w * Rand.range(0.15, 0.85),
          y: y != null ? y + Rand.range(-60, 60) : view.h * Rand.range(0.26, 0.4),
          vx: Rand.range(-560, 560), vy: Rand.range(-900, -280), g: 700,
          rot: Rand.range(0, 6.28), vr: Rand.range(-6, 6),
          w: Rand.range(10, 22), h: Rand.range(14, 34),
          color: Rand.pick(COLORS), life: Rand.range(1.8, 3.2)
        });
      }
      go();
    }
    /* The centre of a node of the end screen, in design px. */
    function at(node) {
      if (!node || !ensure()) return { x: view.w / 2, y: view.h / 2 };
      var r = node.getBoundingClientRect(), c = cvs.getBoundingClientRect();
      var k = c.width ? view.w / c.width : 1;
      return { x: (r.left + r.width / 2 - c.left) * k, y: (r.top + r.height / 2 - c.top) * k };
    }
    /* Sparkles around a node, in front of it: what a star lands with. */
    function glitter(node) {
      if (!ensureFront()) return;
      var pt = at(node);
      var accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ffffff";
      var tint = ["#ffffff", "#fff3b0", accent];
      for (var i = 0; i < 26; i++) {
        add({ k: "glit", front: true, x: pt.x + Rand.range(-170, 170), y: pt.y + Rand.range(-110, 110),
              vy: Rand.range(-50, -10), w: Rand.range(8, 20), life: Rand.range(0.6, 1.4),
              delay: Rand.range(0, 0.5), color: Rand.pick(tint) });
      }
      go();
    }
    /* A shower slanting across the whole screen, for a round lost. */
    function rain() {
      if (!ensureFront()) return;
      for (var i = 0; i < 90; i++) {
        add({ k: "rain", front: true, x: Rand.range(0, view.w * 1.25), y: Rand.range(-200, 0),
              vx: -260, vy: Rand.range(1300, 1700), life: 1.2, delay: Rand.range(0, 1.5) });
      }
      go();
    }
    function clear() {
      parts.length = 0;
      if (cx) cx.clearRect(0, 0, view.w, view.h);
      if (fcx) fcx.clearRect(0, 0, view.w, view.h);
    }
    return { burst: burst, glitter: glitter, rain: rain, at: at, clear: clear };
  })();

