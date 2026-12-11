  /* ===================================================================
     4. AD NETWORK GLUE — the CrazyGames build's stand-in. Seventh
     implementation of the slot packages/platform/mraid.js, web.js,
     capacitor.js, gamepix.js and poki.js already fill, so the shell and
     the bootstrap above and below it are unchanged.

     The CrazyGames build is the web build played inside crazygames.com's
     iframe: same menu, same options, same FR/EN switch (packages/webshell).
     What the portal asks for, and what this file therefore owns, is its
     SDK (HTML5 SDK v3) —

       window.CrazyGames.SDK   loaded by a <script> the builder puts in the
                               <head>, in front of the game
                               (tools/build/build.mjs, crazygamesHead)
       init()                  once, at load, awaited before any other call
       game.loadingStart()     while the game decodes, loadingStop() once
       game.loadingStop()      it can be shown
       game.gameplayStart()    when the player is PLAYING: a round turning,
       game.gameplayStop()     after a first input — and stop on anything
                               that halts it (a card over the round, the
                               end, the menu, an ad). NOT on the tab or
                               the window losing focus: the portal says
                               that one itself
       game.happytime()        a big achievement only (their rule): a
                               level cleared with three stars
       ad.requestAd("midgame") at the start of a round that follows a
                               finished one, never inside a round; the
                               SDK caps it at one per 3 minutes and answers
                               adError "adCooldown" before that
       game.settings.muteAudio the portal's own mute, honoured live
       English                 the default language (their checklist)
       data.setItem/getItem    the save, in the portal's cloud: their
                               Automatic Progress Save does not cover an
                               iframe game's localStorage (CrazyGames
                               support, 2026-12-10) — Delta 10 below

     https://docs.crazygames.com/sdk/ is the reference. Outside the portal
     (localhost) the SDK runs in its `local` environment and simulates the
     ads; on any other host it is `disabled` and every call is a no-op.
     With no SDK at all (an ad blocker, offline) every call below is
     skipped and the game plays as the web build does.

     The first deltas are web.js's, restated rather than shared for the
     reason capacitor.js gives: the targets have to be able to diverge.
     Whoever changes one should read the others.
     =================================================================== */
  var Ad = (function () {
    /* The SDK, or null until init() has resolved: v3 refuses every call made
       before it, so `sdk()` answers only once `inited` is set. */
    var inited = false;
    function raw() {
      try { return (window.CrazyGames && window.CrazyGames.SDK) || null; } catch (e) { return null; }
    }
    function sdk() { return inited ? raw() : null; }
    function game(name) {
      var s = sdk();
      try {
        if (s && s.game && typeof s.game[name] === "function") { s.game[name](); track(name); }
      } catch (e) {}
    }

    /* init() is asked as early as possible, and its promise may REJECT (an
       ad blocker, a host it does not know): the game plays either way. */
    var ready = (function () {
      var s = raw();
      if (!s || typeof s.init !== "function") return null;
      try {
        var p = s.init();
        if (!p || typeof p.then !== "function") { inited = true; return null; }
        return p.then(function () { inited = true; onInit(); });
      } catch (e) { return null; }
    })();

    /* Delta 3 — no install CTA on a portal: the game IS the destination,
       and an outbound link is refused by the portal's review. The band the
       CTA bar reserved goes back to the play area, before the first
       relayout(). */
    CONFIG.layout.ctaHeight = 0;

    /* Delta 6 — the meta layer's REWARDED offers stay off (`adsOn`,
       packages/webshell/meta.js): `Meta.ad` is still the placeholder card,
       and a placeholder on a portal is a fake ad. Turning them on is
       setting this to true once `Meta.ad` calls `Ad.rewarded` below. The
       midgame ad between two rounds does not go through this switch: it is
       the portal's own, and it is what the portal pays on. */
    CONFIG.ads = false;

    /* Delta 5 — the round's FOOT BAR (packages/webshell/view.css). Same
       three numbers as web.js and view.css, changed together. */
    CONFIG.layout.footHeight = 100;

    /* Delta 8 — the game opens in ENGLISH, whatever the browser says: the
       portal's checklist asks for English as the default language. The
       shell resolves it as the player's own choice in OPTIONS (which still
       wins, so French stays one switch away), then ?lang=, then
       CONFIG.web.lang, then the browser (packages/webshell/menu.js,
       pickLang) — and it does so as its script loads, before the SDK has
       answered, so the portal's locale cannot be waited for. */
    CONFIG.web = CONFIG.web || {};
    CONFIG.web.lang = "en";

    /* Delta 1 — the bezel packages/frame-web draws needs a margin of screen
       pixels on a window wider than the frame, which is every desktop
       embed of the portal. Same threshold as frame.css (62/100, 480px). */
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

    /* Delta 9 — the bands are ALWAYS dressed, as on Poki (poki.js, Delta 9):
       the portal's desktop player is a landscape box often under 480 px
       tall, where frame-web leaves the bands bare, and a phone taller than
       9:16 letterboxes above and below. The painting stands behind every
       band, the landscape cut on a window wider than 9:16, the portrait
       cut on a taller one. */
    (function () {
      var art = CONFIG.art || {};
      function url(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } }
      var desk = art.backgroundDesk ? url(art.backgroundDesk) : "";
      var phone = art.backgroundPhone ? url(art.backgroundPhone) : desk;
      if (!desk && !phone) return;
      var root = document.documentElement;
      root.style.setProperty("--cg-band-wide", "url(" + (desk || phone) + ")");
      root.style.setProperty("--cg-band-tall", "url(" + phone + ")");
      root.className += (root.className ? " " : "") + "cg-bands";
      var css =
        ".cg-bands body::before{content:\"\";position:fixed;inset:0;z-index:0;pointer-events:none;" +
        "background-image:linear-gradient(180deg,rgba(4,5,14,.16),rgba(4,5,14,.28) 55%,rgba(4,5,14,.52)),var(--cg-band-wide);" +
        "background-size:auto,cover;background-position:center,center;background-repeat:no-repeat}" +
        "@media (max-aspect-ratio:9/16){.cg-bands body::before{" +
        "background-image:linear-gradient(180deg,rgba(4,5,14,.28),rgba(4,5,14,.16) 50%,rgba(4,5,14,.28)),var(--cg-band-tall)}}";
      var st = document.createElement("style");
      st.setAttribute("data-crazygames", "bands");
      st.appendChild(document.createTextNode(css));
      (document.head || root).appendChild(st);
    })();

    /* Delta 10 — THE SAVE IN THE PORTAL'S CLOUD. The game keeps writing
       through Store (packages/engine/engine.js), on localStorage as
       everywhere; this file mirrors it into the SDK's data module, which
       follows a signed-in player from one device to the next (a guest's
       stays on this browser). One item, `newrare`, holds a snapshot of every
       Store key the game has read or written, stamped with the time of the
       last write — the same stamp is kept locally (`cgSync`).

       At init the two stamps are compared. The cloud is newer (another
       device, a cleared browser): its keys are written into localStorage and
       the page is reloaded ONCE, because the shell reads its saves as its
       scripts load (levels.js and meta.js, `load`), long before the SDK
       answers. The local stamp then equals the cloud's, so the reload cannot
       repeat; and where localStorage cannot even be written, nothing is
       reloaded. Otherwise the local save is the newer one, and it is pushed.
       Nothing is stamped before that comparison: a layer that writes while
       it loads must not make a fresh device look newer than its own cloud.

       The portal's "Progress Save" option has to be ticked at submission,
       or the module answers `dataModuleDisabled` — caught, and the game
       plays on its local save. */
    var CLOUD = "newrare", STAMP = "cgSync";
    var keys = {}, synced = false, pushTimer = null;
    var getRaw = Store.get, setRaw = Store.set, delRaw = Store.del;
    function localStamp() { try { return +localStorage.getItem(STAMP) || 0; } catch (e) { return 0; } }
    function stamp(t) { try { localStorage.setItem(STAMP, String(t)); } catch (e) {} }
    Store.get = function (k, d) {
      var v = getRaw(k, d);
      if (v !== d && v !== undefined) keys[k] = 1;
      return v;
    };
    Store.set = function (k, v) { setRaw(k, v); keys[k] = 1; dirty(); };
    Store.del = function (k) { delRaw(k); delete keys[k]; dirty(); };
    function dirty() {
      if (!synced) return;
      stamp(Date.now());
      clearTimeout(pushTimer);
      pushTimer = setTimeout(push, 400);         // a burst of writes is one push (the SDK debounces too)
    }
    function snapshot() {
      var o = {};
      for (var k in keys) { var v = getRaw(k, undefined); if (v !== undefined) o[k] = v; }
      return o;
    }
    function push() {
      clearTimeout(pushTimer);
      var s = sdk();
      if (!synced || !s || !s.data) return;
      try { s.data.setItem(CLOUD, JSON.stringify({ t: localStamp(), d: snapshot() })); track("cloud", "saved"); }
      catch (e) { track("cloud", (e && (e.code || e.message)) || "refused"); }
    }
    /* true when the page is reloading onto the cloud's save */
    function pull() {
      var s = raw(), cloud = null;
      if (!s || !s.data) { synced = true; return false; }
      try { cloud = JSON.parse(s.data.getItem(CLOUD) || "null"); }
      catch (e) { track("cloud", (e && (e.code || e.message)) || "unreadable"); }
      if (cloud && cloud.d && +cloud.t > localStamp()) {
        for (var k in cloud.d) if (cloud.d.hasOwnProperty(k)) { setRaw(k, cloud.d[k]); keys[k] = 1; }
        stamp(+cloud.t);
        if (localStamp() === +cloud.t) {
          track("cloud", "restored, reloading");
          try { location.reload(); return true; } catch (e) {}
        }
      }
      synced = true;
      if (!cloud || !(+cloud.t >= localStamp())) { if (!localStamp()) stamp(Date.now()); push(); }
      return false;
    }

    /* ── pause and resume ─────────────────────────────────────────────────
       An ad, the portal's mute and the tab going to the background all
       silence the game, and any may come while another still holds: flags,
       and the game runs only when none of the first two is up. Frozen is
       the loop, the bed and the audio context; muted is the audio context
       alone (the portal's mute stops the sound, not the round). The
       player's own sound switches are never touched, so what comes back is
       exactly what they had. */
    var by = { ad: false, hidden: false };
    var frozen = false, portalMute = false;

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
    /* The end of an ask: a full thaw when the ad had started, otherwise the
       loop held at the ask is let go, and the shell re-pauses it if a card
       still stands over the round (view.js, guardVisibility). */
    function release() {
      if (frozen) { settle(); return; }
      if (by.hidden) return;
      try { Loop.resume(); } catch (e) {}
      try { document.dispatchEvent(new Event("visibilitychange")); } catch (e) {}
    }
    function wakeAudio() {
      var a = Sound.ctx();
      try { if (a && a.state === "suspended") a.resume(); } catch (e) {}
    }
    /* The portal's mute — `muteAudio`, which their rules say takes priority
       over the game's own switches. It goes THROUGH those switches rather
       than around them: suspending the audio context does not hold, since
       the first gesture unlocks it again (Sound.unlock). So the motor's two
       setters are wrapped here: the shell still sets what the PLAYER chose
       (packages/webshell/menu.js, from OPTIONS, persisted), and what reaches
       the motor is that choice OR the portal's mute. The player's saved
       settings are never written. */
    var wantSfx = Sound.isMuted(), wantMusic = Music.isMuted();
    var setSfx = Sound.setMuted, setMusic = Music.setMuted;
    Sound.setMuted = function (v) { wantSfx = !!v; setSfx(wantSfx || portalMute); };
    Music.setMuted = function (v) { wantMusic = !!v; setMusic(wantMusic || portalMute); };
    function hush() {
      setSfx(wantSfx || portalMute);
      setMusic(wantMusic || portalMute);
    }

    /* ── gameplayStart / gameplayStop ─────────────────────────────────────
       ONE question, asked after anything that may change its answer: is the
       player playing right now? A round on screen, its loop turning (a card
       over it pauses the loop: view.js, Modal), a first input already given
       (the very first launch opens straight on a round, frozen under the
       Help card), and no ad running. The SDK hears only the CHANGES of that
       answer, so it never gets two starts or two stops in a row. */
    var screen = "loading", input = false, inAd = false, playing = false;

    /* The tab being hidden pauses the loop (the engine's own listener),
       and that would read as a stop: the portal asks for none on a focus
       loss, so the hidden state is read as "still playing". */
    function playingNow() {
      return screen === "playing" && input && !inAd && (document.hidden || Loop.live());
    }
    function sync() {
      if (inAd || !inited) return;
      var now = playingNow();
      if (now === playing) return;
      playing = now;
      game(now ? "gameplayStart" : "gameplayStop");
    }

    /* The loop is the engine's, one section up: every way it is paused,
       resumed, started or stopped — a card, the tab, the outro, a round
       starting — goes through these four, so wrapping them is how this
       file hears about it without the shell learning the portal exists. */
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

    /* ── the midgame ad ───────────────────────────────────────────────────
       At the START of a round that follows a finished one, whichever way
       the player came (the end screen's replay or next, home, the map):

         a round ENDS      → an ad is owed
         a round STARTS    → it is asked for, if one is owed

       so the first round of a session never opens on one, a round left
       from the pause card (which calls no endRound) owes none, and the end
       screen is never covered. The portal decides whether an ad actually
       plays and caps how often, so there is no timer here. */
    var owed = false;

    function midgame(done) {
      var s = sdk(), fired = false;
      function fin(ok) {
        if (fired) return; fired = true;
        inAd = false; by.ad = false; release(); sync();
        if (done) done(!!ok);
      }
      if (!s || !s.ad || typeof s.ad.requestAd !== "function") { fin(false); return; }
      /* The round is HELD from the ask — its entrance must not play to a
         screen the ad is about to cover, and the portal wants the input
         blocked meanwhile — but the sound is cut only once the ad has
         started (their rule): an ask with no fill or on cooldown comes back
         through adError at once, and the player hears nothing stop. */
      inAd = true;
      try { Loop.pause(); } catch (e) {}
      try {
        s.ad.requestAd("midgame", {
          adStarted: function () { by.ad = true; settle(); track("midgame", "started"); },
          adFinished: function () { track("midgame", "finished"); fin(true); },
          adError: function (err) { track("midgame", (err && (err.code || err.message)) || "no fill"); fin(false); }
        });
      } catch (e) { fin(false); }
      setTimeout(function () { fin(false); }, 60000);   // a belt for an SDK that never answers
    }

    /* Not called yet: `Meta.ad` (packages/webshell/meta.js) is the one place
       a rewarded ad is played from, and it is still a placeholder (Delta 6).
       done(granted) — the reward is owed only once adFinished is heard. */
    function rewarded(done) {
      var s = sdk(), fired = false;
      function fin(ok) {
        if (fired) return; fired = true;
        inAd = false; by.ad = false; release(); sync();
        if (done) done(!!ok);
      }
      if (!s || !s.ad || typeof s.ad.requestAd !== "function") { fin(false); return; }
      inAd = true;
      try { Loop.pause(); } catch (e) {}
      try {
        s.ad.requestAd("rewarded", {
          adStarted: function () { by.ad = true; settle(); },
          adFinished: function () { fin(true); },
          adError: function () { fin(false); }
        });
      } catch (e) { fin(false); }
    }

    /* ── happytime ────────────────────────────────────────────────────────
       The SDK's one celebration signal, for a BIG achievement and used
       sparingly (their rule: not every level cleared) — so a level
       cleared with all three stars, as its end screen opens. The result is read through onResult,
       registered last (watchVisibility runs from init(), after the level
       layer's filter), so `stars` is the level's own count. */
    var lastResult = null;

    function happy() {
      var r = lastResult;
      lastResult = null;
      if (r && r.stars >= 3) game("happytime");
    }

    function onScreen(s) {
      screen = s;
      if (s === "end") { owed = true; happy(); }
      if (s === "playing" && owed) {
        owed = false;
        /* Held from here: setState("playing") is followed by Loop.start()
           (packages/engine/bootstrap.js, startGame), whose sync() would say
           gameplayStart before the ad. The ad itself is asked after the
           current task, or the loop starting would run the round under it. */
        inAd = true;
        setTimeout(function () { midgame(); }, 0);
        return;
      }
      sync();
    }

    /* init() has resolved: the loading is said, the portal's mute is read
       and followed. */
    var reloading = false;
    function onInit() {
      var s = raw();
      if (pull()) { reloading = true; return; }
      game("loadingStart");
      try {
        var st = s.game && s.game.settings;
        portalMute = !!(st && st.muteAudio);
        hush();
        if (s.game && typeof s.game.addSettingsChangeListener === "function") {
          s.game.addSettingsChangeListener(function (next) {
            portalMute = !!(next && next.muteAudio);
            hush();
          });
        }
      } catch (e) {}
    }

    /* init() resolved (or failed, or never answered): the loading is over,
       the portal is told so, and the game is shown. */
    function whenReady(cb) {
      var fired = false;
      function go() {
        if (fired || reloading) return; fired = true;
        game("loadingStop");
        cb();
        sync();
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
        if (document.hidden) push();             // the tab may never come back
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
      onResult(function (r) { lastResult = r; });
      onState(onScreen);
    }

    /* There is no store to open from a portal, and an outbound link is
       refused there. The web shell rewires every button that called this
       one and the CTA bar is hidden, so reaching it means a button was
       missed. */
    function openStore() { track("cta_click_ignored"); }

    function track(event, data) { try { console.log("[crazygames]", event, data || ""); } catch (e) {} }
    return {
      whenReady: whenReady, watchVisibility: watchVisibility, openStore: openStore, track: track,
      interstitial: midgame, rewarded: rewarded
    };
  })();
