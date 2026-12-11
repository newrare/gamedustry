  /* ===================================================================
     4. AD NETWORK GLUE — the GamePix build's stand-in. Fifth
     implementation of the slot packages/platform/mraid.js, web.js and
     capacitor.js already fill, so the shell and the bootstrap above and
     below it are unchanged.

     The GamePix build is the web build played inside the GamePix Player
     (an iframe on gamepix.com and on its partner sites): same menu, same
     options, same FR/EN switch (packages/webshell). What the portal asks
     for, and what this file therefore owns, is its SDK —

       window.GamePix   loaded by a <script> the builder puts in the
                        <head>, in front of the game, with the manual
                        lifecycle (tools/build/build.mjs, gamepixHead)
       lifecycle        loading(pct) → loaded() → gameStart()
       events           "pause" / "resume": the Player's own, fired around
                        every ad and whenever the portal covers the game
       ads              interstitial(), between two rounds and never
                        inside one
       moments          happyMoment() / sadMoment(), one per finished round

     https://partners.gamepix.com/sdk/doc/javascript is the reference.
     Outside the Player (localhost, file://) the SDK simulates it, and
     ?gpx_ad=success|nofill|error&gpx_inspector=1 drive the simulation.
     With no SDK at all (the script blocked, or offline) every call below
     is skipped and the game plays as the web build does.

     The first deltas are web.js's, restated rather than shared for the
     reason capacitor.js gives: the targets have to be able to diverge.
     Whoever changes one should read the others.
     =================================================================== */
  var Ad = (function () {
    /* The SDK's global, or null. Read at every use and never cached: the
       script is synchronous and in front of this one, so it is there or it
       never will be, but a call through a stale handle is not worth saving
       a property read. */
    function sdk() {
      try { return window.GamePix || null; } catch (e) { return null; }
    }

    /* Delta 3 — no install CTA on a portal: the game IS the destination,
       and an outbound link is refused by their review. The band the CTA bar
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

    /* Delta 8 — the language is the portal's. The shell resolves it as the
       player's own choice in OPTIONS, then ?lang=, then CONFIG.web.lang,
       then the browser (packages/webshell/menu.js); the Player's answer
       takes the third seat, so the player's switch still wins and a
       language the game does not ship still falls back to English. */
    (function () {
      var gp = sdk();
      if (!gp || typeof gp.lang !== "function") return;
      try {
        var code = gp.lang();
        if (typeof code !== "string" || !code) return;
        CONFIG.web = CONFIG.web || {};
        CONFIG.web.lang = code;
      } catch (e) {}
    })();

    /* The script is parsed and the assets are still decoding: half way.
       The Player draws its own bar from this, over the motor's loading
       screen. Progress may only go up, and whenReady() below says 100. */
    (function () {
      var gp = sdk();
      try { if (gp && gp.lifecycle) gp.lifecycle.loading(50); } catch (e) {}
    })();

    /* ── pause and resume ─────────────────────────────────────────────────
       Two things freeze the game and either may come while the other still
       holds: the Player (an ad, its own overlay) and the tab going to the
       background. So it is a pair of flags rather than a call each way —
       the game runs only when neither is up — and the handlers are
       idempotent, which the SDK asks for: it may fire one twice in a row.

       Frozen means the loop (the world, the clock, the entrance), the bed,
       and every sound: Music.pause() only suspends the audio context while
       a bed is playing, so a player who switched the music off would still
       hear an effect's tail under an ad. The context is suspended here
       whatever the bed is doing, and the player's own two switches are
       never touched — what comes back is exactly what they had. */
    var by = { player: false, hidden: false };
    var frozen = false;

    function settle() {
      var want = by.player || by.hidden;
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
      /* Music.pause() suspends the context 300 ms AFTER it is called, to let
         its fade finish. An ad with no fill resumes sooner than that, and
         the late suspend would then silence the round it came back to. */
      setTimeout(function () { if (!frozen) wakeAudio(); }, 400);
      /* A card open over the round holds the loop paused, and it is the web
         shell that knows (packages/webshell/view.js, guardVisibility): it
         re-pauses on the tab coming back, having registered last. The same
         question is being asked here — "the game is back, may the round
         run?" — so it is asked the same way. This file's own listener
         reads document.hidden, which has not changed, and does nothing. */
      try { document.dispatchEvent(new Event("visibilitychange")); } catch (e) {}
    }
    function wakeAudio() {
      var a = Sound.ctx();
      try { if (a && a.state === "suspended") a.resume(); } catch (e) {}
    }

    /* ── the interstitial ─────────────────────────────────────────────────
       Between two rounds, never inside one and never on a timer (their
       submission guidelines). The moment is the START of a round that
       follows a finished one, whichever way the player came — the end
       screen's replay or next, or home, the map and a level picked there:

         a round ENDS      → an ad is owed
         a round STARTS    → it is asked for, if one is owed and the last
                             one is far enough behind

       so the first round of a session never opens on one, a round left
       from the pause card (which calls no endRound) owes none, and the end
       screen — the score, the stars, the gift — is never covered. The SDK
       fires "pause" itself before it shows anything and "resume" when it
       is gone, so the round's entrance simply plays once the ad has. */
    var AD_GAP = 120;                 // seconds between two interstitials, at least
    var owed = false, lastAd = -1e9, started = false;

    function now() { return Date.now() / 1000; }

    function interstitial(done) {
      var gp = sdk(), fired = false;
      function fin(ok) { if (fired) return; fired = true; if (done) done(!!ok); }
      if (!gp || !gp.ads || typeof gp.ads.interstitial !== "function") { fin(false); return; }
      lastAd = now();
      try {
        gp.ads.interstitial().then(
          function (r) { track("interstitial", r && r.success ? "shown" : (r && r.message) || "no fill"); fin(r && r.success); },
          function () { fin(false); });
      } catch (e) { fin(false); }
    }

    /* Not called yet: `Meta.ad` (packages/webshell/meta.js) is the one place
       a rewarded ad is played from, and it is still a placeholder (Delta 6).
       done(granted) — the reward is owed only when the SDK says success. */
    function rewarded(done) {
      var gp = sdk(), fired = false;
      function fin(ok) { if (fired) return; fired = true; if (done) done(!!ok); }
      if (!gp || !gp.ads || typeof gp.ads.reward !== "function") { fin(false); return; }
      try {
        gp.ads.reward().then(function (r) { fin(r && r.success); }, function () { fin(false); });
      } catch (e) { fin(false); }
    }

    /* ── happy and sad moments ────────────────────────────────────────────
       The SDK's two analytics signals, which the Player ranks a game on:
       one per finished round, said as the end screen opens. The result is
       read through onResult, registered last (watchVisibility runs from
       init(), after the level layer's filter), so `stars` is the level's
       own count: a star or more is a level cleared, none a level failed.
       A round left from the pause card calls no endRound and says nothing. */
    var lastResult = null;

    function moment() {
      var gp = sdk(), r = lastResult;
      lastResult = null;
      if (!gp || !r) return;
      try {
        if (r.stars > 0) { if (typeof gp.happyMoment === "function") gp.happyMoment("level_complete"); }
        else if (typeof gp.sadMoment === "function") gp.sadMoment("level_failed");
      } catch (e) {}
    }

    function onScreen(s) {
      if (s === "end") { owed = true; moment(); return; }
      if (s !== "playing") return;
      /* gameStart() is said once, on the first round: the SDK ignores every
         call after the first, and so does this. */
      if (!started) {
        started = true;
        var gp = sdk();
        try { if (gp && gp.lifecycle) gp.lifecycle.gameStart(); } catch (e) {}
      }
      if (!owed || now() - lastAd < AD_GAP) return;
      owed = false;
      /* After the current task: setState("playing") is followed by
         Loop.start() (packages/engine/bootstrap.js, startGame), which
         un-pauses the loop — an ad asked for from inside the hook would be
         paused for and then run over by the round starting under it. */
      setTimeout(function () { interstitial(); }, 0);
    }

    /* The Player says when the game may be shown: loaded() resolves on its
       acknowledgement, on its timeout, and at once where there is none. The
       timer is this file's own belt, for an SDK that never answers. */
    function whenReady(cb) {
      var gp = sdk(), fired = false;
      function go() { if (fired) return; fired = true; cb(); }
      if (!gp || !gp.lifecycle) { go(); return; }
      try {
        gp.lifecycle.loading(100);
        var p = gp.lifecycle.loaded();
        if (p && typeof p.then === "function") p.then(go, go); else go();
      } catch (e) { go(); }
      setTimeout(go, 5000);
    }

    /* Called once from init(), after every section has run — which is why
       the SDK's events and the state hook are registered here and not at
       the top of this file: onState's list belongs to the shell, one
       section further down. */
    function watchVisibility() {
      document.addEventListener("visibilitychange", function () {
        by.hidden = !!document.hidden;
        settle();
        /* The engine has a listener of its own, registered before this one,
           and it resumes the loop and the bed whenever the tab comes back
           (packages/engine/engine.js) — under an ad the Player is still
           showing, too. Freezing again costs nothing and is the last word. */
        if (frozen) freeze();
      });
      var gp = sdk();
      if (gp && gp.events && typeof gp.events.on === "function") {
        gp.events.on("pause", function () { by.player = true; settle(); });
        gp.events.on("resume", function () { by.player = false; settle(); });
      }
      onResult(function (r) { lastResult = r; });
      onState(onScreen);
    }

    /* There is no store to open from a portal, and an outbound link is
       refused there. The web shell rewires every button that called this
       one and the CTA bar is hidden, so reaching it means a button was
       missed. */
    function openStore() { track("cta_click_ignored"); }

    function track(event, data) { try { console.log("[gamepix]", event, data || ""); } catch (e) {} }
    return {
      whenReady: whenReady, watchVisibility: watchVisibility, openStore: openStore, track: track,
      interstitial: interstitial, rewarded: rewarded
    };
  })();
