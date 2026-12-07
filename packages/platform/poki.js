  /* ===================================================================
     4. AD NETWORK GLUE — the Poki build's stand-in. Sixth implementation
     of the slot packages/platform/mraid.js, web.js, capacitor.js and
     gamepix.js already fill, so the shell and the bootstrap above and
     below it are unchanged.

     The Poki build is the web build played inside poki.com's iframe: same
     menu, same options, same FR/EN switch (packages/webshell). What Poki
     asks for, and what this file therefore owns, is its SDK —

       window.PokiSDK   loaded by a <script> the builder puts in the
                        <head>, in front of the game
                        (tools/build/build.mjs, pokiHead)
       init()           once, at load; gameLoadingFinished() once the
                        game can be shown
       gameplayStart()  when the player is PLAYING: a round turning, after
       gameplayStop()   a first input — and stop on anything that halts it
                        (a card over the round, the end, the menu, the tab
                        hidden). Never twice in a row, never during an ad.
       commercialBreak  at the start of a round that follows a finished
                        one: "about to head back into gameplay". Poki
                        decides whether an ad actually plays, so there is
                        no timer here (their rules forbid one).

     https://developers.poki.com/guide/sdk-overview and
     /guide/requirements-quality are the reference; test in the Poki
     Inspector (https://inspector.poki.dev/). With no SDK at all (an ad
     blocker, offline) every call below is skipped and the game plays as
     the web build does, which Poki requires.

     The first deltas are web.js's, restated rather than shared for the
     reason capacitor.js gives: the targets have to be able to diverge.
     Whoever changes one should read the others.
     =================================================================== */
  var Ad = (function () {
    /* The SDK's global, or null. Read at every use, never cached. */
    function sdk() {
      try { return window.PokiSDK || null; } catch (e) { return null; }
    }
    function call(name) {
      var p = sdk();
      try { if (p && typeof p[name] === "function") { p[name](); track(name); } } catch (e) {}
    }

    /* init() is asked as early as possible: the SDK fetches its ad stack
       while the game decodes its assets. Its promise also REJECTS under an
       ad blocker, and the game must play then too — so both ends settle it. */
    var ready = (function () {
      var p = sdk();
      if (!p || typeof p.init !== "function") return null;
      try { return p.init(); } catch (e) { return null; }
    })();

    /* Delta 3 — no install CTA on a portal: the game IS the destination,
       and an outbound link is refused by Poki's review. The band the CTA bar
       reserved goes back to the play area, before the first relayout(). */
    CONFIG.layout.ctaHeight = 0;

    /* Delta 6 — the meta layer's REWARDED offers stay off (`adsOn`,
       packages/webshell/meta.js): `Meta.ad` is still the placeholder card,
       and a placeholder on a portal is a fake ad. Turning them on is
       setting this to true once `Meta.ad` calls `Ad.rewarded` below. The
       interstitial between two rounds does not go through this switch: it
       is the portal's own, and it is what the portal pays on. */
    CONFIG.ads = false;

    /* Delta 5 — the round's FOOT BAR (packages/webshell/view.css). Same
       three numbers as web.js and view.css, changed together. */
    CONFIG.layout.footHeight = 100;

    /* Delta 1 — the bezel packages/frame-web draws needs a margin of screen
       pixels on a window wider than the frame, which is every desktop
       embed of the Player. Same threshold as frame.css (62/100, 480px). */
    function framePad() {
      var w = window.innerWidth, h = window.innerHeight;
      if (h < 480 || w / h < 0.62) return 0;
      return Math.min(30, Math.round(h * 0.035));
    }
    try {
      Object.defineProperty(CONFIG.layout, "framePad", { get: framePad });
    } catch (e) {
      CONFIG.layout.framePad = framePad();     // ES3 WebView: fixed at load
    }

    /* Delta 4 — the landscape cut of the game's painting, for the bands a
       window wider than the frame has. Same contract as web.js: the class
       travels with the URL so an absent picture gets no scrim. */
    (function () {
      var desk = CONFIG.art && CONFIG.art.backgroundDesk;
      if (!desk) return;
      var url = desk;
      try { url = new URL(desk, document.baseURI).href; } catch (e) {}
      var root = document.documentElement;
      root.style.setProperty("--art-bg-desk", "url(" + url + ")");
      root.className += (root.className ? " " : "") + "has-art-desk";
    })();

    /* Delta 9 — the bands are ALWAYS dressed. packages/frame-web dresses
       them only on a window wider than 62/100 and at least 480px tall,
       because the site's 9:16 modal and a phone have none. Poki has both
       cases frame-web leaves bare: its desktop player at 640x360 and
       836x470 (under 480px), and a phone taller than 9:16 (a Galaxy S20),
       where the letterbox is above and below the frame. So here the
       painting stands behind every band, whatever the window: the
       landscape cut on a window wider than 9:16, the portrait cut on a
       taller one. Same layer, same scrim as frame-web's (z-index 0, under
       #backdrop and #stage), written after it so it is the last word; the
       bezel stays frame-web's, on the windows tall enough to carry it. */
    (function () {
      var art = CONFIG.art || {};
      function url(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } }
      var desk = art.backgroundDesk ? url(art.backgroundDesk) : "";
      var phone = art.backgroundPhone ? url(art.backgroundPhone) : desk;
      if (!desk && !phone) return;
      var root = document.documentElement;
      root.style.setProperty("--poki-band-wide", "url(" + (desk || phone) + ")");
      root.style.setProperty("--poki-band-tall", "url(" + phone + ")");
      root.className += (root.className ? " " : "") + "poki-bands";
      var css =
        ".poki-bands body::before{content:\"\";position:fixed;inset:0;z-index:0;pointer-events:none;" +
        "background-image:linear-gradient(180deg,rgba(4,5,14,.16),rgba(4,5,14,.28) 55%,rgba(4,5,14,.52)),var(--poki-band-wide);" +
        "background-size:auto,cover;background-position:center,center;background-repeat:no-repeat}" +
        "@media (max-aspect-ratio:9/16){.poki-bands body::before{" +
        "background-image:linear-gradient(180deg,rgba(4,5,14,.28),rgba(4,5,14,.16) 50%,rgba(4,5,14,.28)),var(--poki-band-tall)}}";
      var st = document.createElement("style");
      st.setAttribute("data-poki", "bands");
      st.appendChild(document.createTextNode(css));
      (document.head || root).appendChild(st);
    })();

    /* ── pause and resume ─────────────────────────────────────────────────
       An ad and the tab going to the background both freeze the game, and
       either may come while the other still holds: a pair of flags, the
       game runs only when neither is up. Frozen is the loop, the bed and
       the audio context — the player's own sound switches are never
       touched, so what comes back is exactly what they had. Poki requires
       the game's audio to be silent under an ad. */
    var by = { ad: false, hidden: false };
    var frozen = false;

    function settle() {
      var want = by.ad || by.hidden;
      if (want === frozen) return;
      frozen = want;
      if (frozen) freeze(); else thaw();
    }
    function freeze() {
      Loop.pause();
      Music.pause();
      var a = Sound.ctx();
      try { if (a && a.state === "running") a.suspend(); } catch (e) {}
    }
    function thaw() {
      Loop.resume();
      Music.resume();
      wakeAudio();
      /* Music.pause() suspends the context 300 ms after it is called, for
         its fade: an ad with no fill comes back sooner than that. */
      setTimeout(function () { if (!frozen) wakeAudio(); }, 400);
      /* A card open over the round holds the loop paused, and the web shell
         is the one that knows (packages/webshell/view.js, guardVisibility):
         it re-pauses on this event, having registered last. */
      try { document.dispatchEvent(new Event("visibilitychange")); } catch (e) {}
    }
    function wakeAudio() {
      var a = Sound.ctx();
      try { if (a && a.state === "suspended") a.resume(); } catch (e) {}
    }

    /* ── gameplayStart / gameplayStop ─────────────────────────────────────
       ONE question, asked after anything that may change its answer: is the
       player playing right now? A round on screen, its loop turning (a card
       over it pauses the loop: view.js, Modal), a first input already given
       (Poki: never on load — the very first launch opens straight on a
       round, frozen under the Help card), and no ad running. The SDK hears
       only the CHANGES of that answer, so it never gets two starts or two
       stops in a row, and nothing at all while an ad plays. */
    var screen = "loading", input = false, inAd = false, playing = false;

    function playingNow() {
      return screen === "playing" && input && !inAd && !document.hidden && Loop.live();
    }
    function sync() {
      if (inAd) return;
      var now = playingNow();
      if (now === playing) return;
      playing = now;
      call(now ? "gameplayStart" : "gameplayStop");
    }

    /* The loop is the engine's, one section up: every way it is paused,
       resumed, started or stopped — a card, the tab, the outro, a round
       starting — goes through these four, so wrapping them is how this
       file hears about it without the shell learning Poki exists. */
    ["pause", "resume", "start", "stop"].forEach(function (k) {
      var f = Loop[k];
      Loop[k] = function () { var r = f.apply(Loop, arguments); sync(); return r; };
    });

    function onInput() {
      if (input) return;
      input = true;
      /* After the handler: a PLAY tap starts the round in that same event. */
      setTimeout(sync, 0);
    }

    /* ── the commercial break ─────────────────────────────────────────────
       At the START of a round that follows a finished one, whichever way
       the player came (the end screen's replay or next, home, the map):

         a round ENDS      → a break is owed
         a round STARTS    → it is asked for, if one is owed

       so the first round of a session never opens on one, a round left
       from the pause card (which calls no endRound) owes none, and the end
       screen is never covered. gameplayStop() was said when the round
       ended; gameplayStart() is said by sync() once the break is over. */
    var owed = false;

    function commercialBreak(done) {
      var p = sdk(), fired = false;
      function fin() {
        if (fired) return; fired = true;
        inAd = false; by.ad = false; settle(); sync();
        if (done) done();
      }
      if (!p || typeof p.commercialBreak !== "function") { fin(); return; }
      /* The round is held from the ask, not only from the ad's first frame:
         the round's entrance must not play to a screen the ad is about to
         cover. A break with no ad comes back at once. */
      inAd = true; by.ad = true; settle();
      try {
        var r = p.commercialBreak(function () { by.ad = true; settle(); });
        track("commercialBreak");
        if (r && typeof r.then === "function") r.then(fin, fin); else fin();
      } catch (e) { fin(); }
      setTimeout(fin, 60000);          // a belt for an SDK that never answers
    }

    /* Not called yet: `Meta.ad` (packages/webshell/meta.js) is the one place
       a rewarded ad is played from, and it is still a placeholder (Delta 6).
       done(granted) — the reward is owed only when the SDK says so. */
    function rewarded(done) {
      var p = sdk(), fired = false;
      function fin(ok) {
        if (fired) return; fired = true;
        inAd = false; by.ad = false; settle(); sync();
        if (done) done(!!ok);
      }
      if (!p || typeof p.rewardedBreak !== "function") { fin(false); return; }
      inAd = true;
      try {
        var r = p.rewardedBreak(function () { by.ad = true; settle(); });
        if (r && typeof r.then === "function") r.then(fin, function () { fin(false); }); else fin(false);
      } catch (e) { fin(false); }
    }

    function onScreen(s) {
      screen = s;
      if (s === "end") owed = true;
      if (s === "playing" && owed) {
        owed = false;
        /* Held from here: setState("playing") is followed by Loop.start()
           (packages/engine/bootstrap.js, startGame), whose sync() would say
           gameplayStart before the break. The break itself is asked after
           the current task, or the loop starting would run the round under
           the ad. */
        inAd = true;
        setTimeout(function () { commercialBreak(); }, 0);
        return;
      }
      sync();
    }

    /* init() resolved (or failed, or never answered): the game is loaded,
       Poki is told so, and the game is shown. */
    function whenReady(cb) {
      var fired = false;
      function go() {
        if (fired) return; fired = true;
        call("gameLoadingFinished");
        cb();
      }
      if (!ready || typeof ready.then !== "function") { go(); return; }
      ready.then(go, go);
      setTimeout(go, 5000);
    }

    /* Called once from init(), after every section has run — which is why
       the state hook is registered here: onState's list belongs to the
       shell, one section further down. */
    function watchVisibility() {
      document.addEventListener("visibilitychange", function () {
        by.hidden = !!document.hidden;
        settle();
        /* The engine's own listener resumes the loop and the bed whenever
           the tab comes back, under an ad still playing too. Freezing again
           costs nothing and is the last word. */
        if (frozen) freeze();
        sync();
      });
      window.addEventListener("pointerdown", onInput, true);
      window.addEventListener("keydown", onInput, true);
      window.addEventListener("touchstart", onInput, true);
      onState(onScreen);
    }

    /* There is no store to open from Poki, and an outbound link is refused
       there. The web shell rewires every button that called this one and
       the CTA bar is hidden, so reaching it means a button was missed. */
    function openStore() { track("cta_click_ignored"); }

    function track(event, data) { try { console.log("[poki]", event, data || ""); } catch (e) {} }
    return {
      whenReady: whenReady, watchVisibility: watchVisibility, openStore: openStore, track: track,
      interstitial: commercialBreak, rewarded: rewarded
    };
  })();
