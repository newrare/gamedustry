  /* ===================================================================
     5. SHELL — state machine, HUD, overlay, intro, end screen.
     The parts of a playable that never change shape between games.
     =================================================================== */

  var State = "loading";   // loading | intro | playing | end

  /* Anything bolted on top of the shell needs to know when the screen changes
     — the web target repaints the menu scene on every entry into "intro". The
     motor itself never registers a hook; a playable ships an empty list. */
  var stateHooks = [];
  function onState(fn) { stateHooks.push(fn); }

  function setState(s) {
    State = s;
    ["loading", "intro", "end"].forEach(function (n) {
      $("screen-" + n).classList.toggle("hidden", n !== s);
    });
    $("hud").classList.toggle("hidden", s !== "playing");
    $("cta-bar").classList.toggle("hidden", s !== "playing");
    $("backdrop").classList.toggle("on", s === "end");
    /* THE END SCREEN'S TWO BUTTONS GO WITH IT. `.show` is what makes them
       visible AND `pointer-events:auto`, and until this line it was only ever
       removed by the NEXT end screen — so from the second round on, a closed
       #screen-end left two invisible, fully hit-testable rectangles sitting in
       the middle of the play area. `pointer-events:none` on the screen does
       not win against `auto` on a descendant, so a tap that landed on one of
       them re-entered startGame (or Ad.openStore in a playable) from inside a
       running round, and the frame carried another loop on top of the last.
       The stylesheet says the same thing again at the same specificity; this
       is the one that also takes the focus off a button nobody can see. */
    /* Any screen but the end one is a round that is not ending: the outro's
       guard goes with it, so the next round can end at all. */
    if (s !== "end") {
      ending = false;
      EndScreen.clear();                  // the reveal's timers go with it
      ["btn-install", "btn-replay"].forEach(function (id) {
        var b = $(id);
        b.classList.remove("show");
        if (document.activeElement === b) b.blur();
      });
    }
    if (s !== "playing") { Overlay.clear(); ScreenFx.clear(); Enter.cancel(); }   // a round left mid-entrance
    Notify.state(s);
    Notify.round(s);                      // the discoveries' pacing (Notify.learn)
    Ad.track("state", s);
    for (var i = 0; i < stateHooks.length; i++) stateHooks[i](s);
  }

  /* --- Fit — measured display type ---------------------------------------

     The motor's display sizes were eyeballed against the system stack, and the
     strings are not fixed: "OUT OF BALLS!" is 703px of a 624px band at 96px,
     "OUT OF PULSES!" 766px, and a six-digit score is wider than the five-digit
     one .eo-score was sized on. Four playables wrapped their end title onto two
     lines before any font was added; a game's own face on the web moves every
     width again (Orbitron's digits +24%, Bebas Neue -40%).

     So measure and scale DOWN, never up. No size to re-tune per game, per
     language or per face. The nodes are `nowrap` in the stylesheet, which is
     what makes scrollWidth the true one-line width.

     Room is the design width minus the .screen padding; the web front end
     overrides #intro-title, which lives in its own inset header. Nothing here
     watches for resize on purpose: the frame is a fixed 720x1280 design space
     that CSS scales as a whole, so a fit is deterministic.

     #intro-title is in the list for the game that has no logotype: once
     `assets/image/embed/<slug>-title.png` exists, Art puts an <img> inside that node
     and there is no type left to measure, so the fit is a no-op. All thirteen
     are in that case today. The end title and the score are always type. */
  var Fit = (function () {
    var ROOM = { "intro-title": 624, "eo-title": 624, "eo-score": 624 };
    var MIN  = { "intro-title": 44,  "eo-title": 44,  "eo-score": 60 };

    /* `text` measures a string the node does not carry yet — the score is fitted
       against its final value before the count-up starts, so the number never
       outgrows the size mid-animation. */
    function one(id, text) {
      var n = $(id);
      if (!n) return;
      var had = null;
      if (text != null) { had = n.textContent; n.textContent = text; }
      n.style.fontSize = "";                  // back to the size the CSS asks for
      var size = parseFloat(window.getComputedStyle(n).fontSize);
      var room = ROOM[id] || 624, min = MIN[id] || 44;
      /* Shrink, measure, repeat. One pass would do if width scaled with size,
         and it does not: letter-spacing is a fixed px value, so 13 caps carry
         52px of tracking whatever the size. Two or three passes converge. */
      if (size && n.scrollWidth) {
        for (var i = 0; i < 6 && n.scrollWidth > room && size > min; i++) {
          size = Math.max(min, Math.floor(size * room / n.scrollWidth) - 1);
          n.style.fontSize = size + "px";
        }
      }
      if (had != null) n.textContent = had;
    }

    /* `box` is the same shrink against the room a node ALREADY HAS, for a
       panel whose width is decided by the layout rather than by the design
       frame: the level card's name sits beside a column of flames that is not
       always there, and its objective is one sentence per game per language.
       Same rule as above — measure and scale DOWN, never up — and the same
       requirement: the node is `nowrap`, or scrollWidth is not a one-line
       width. A row of several nodes is fitted by giving the ROW the size and
       writing its children in `em` (packages/webshell/levels.css). */
    function box(n, min) {
      if (!n) return;
      n.style.fontSize = "";                  // back to the size the CSS asks for
      n.style.whiteSpace = "";
      var size = parseFloat(window.getComputedStyle(n).fontSize);
      var room = n.clientWidth, floor = min || 12;
      if (!size || !room) return;
      for (var i = 0; i < 6 && n.scrollWidth > room && size > floor; i++) {
        size = Math.max(floor, Math.floor(size * room / n.scrollWidth) - 1);
        n.style.fontSize = size + "px";
      }
      /* THE FLOOR WINS OVER THE ONE LINE. A line still too wide at its floor
         takes a second one rather than going under it (CLAUDE.md, the type
         floor): a statement on two lines reads, one in 12 px does not. */
      if (n.scrollWidth > room) n.style.whiteSpace = "normal";
    }

    function all() { for (var id in ROOM) if (ROOM.hasOwnProperty(id)) one(id); }
    function room(id, px) { if (px != null) ROOM[id] = px; return ROOM[id]; }

    return { one: one, all: all, box: box, room: room };
  })();

  // --- HUD ---------------------------------------------------------------
  var HUD = (function () {
    var target = 0, shown = 0, colorT = null, written = null;
    // The roll passes through the same rounded figure on several frames: written once.
    function write(v) { if (v !== written) { written = v; $("hud-score").textContent = v; } }
    // Set the score target; the displayed number eases toward it (see tick).
    function setScore(v) { target = v; Record.check(v); }
    function setScoreNow(v) { target = shown = v; write(Math.round(v)); Record.check(v); }
    function tick(dt) {
      if (shown === target) return;
      shown += (target - shown) * Math.min(1, dt * 14);
      if (Math.abs(target - shown) < 0.5) shown = target;
      write(Math.round(shown));
    }
    /* Punch the score on a gain — the single most useful piece of HUD juice.
       The animation is restarted by swapping between two identical ones rather
       than with the classic `remove class; void offsetWidth; add class`:
       reading offsetWidth forces a synchronous layout of the whole frame, and
       it happens on the exact frame a pickup already costs the most (a sound, a
       callout, a particle burst). Two animation names restart on their own. */
    var alt = false;
    function punch(color) {
      var el = $("hud-score");
      el.classList.remove(alt ? "bump" : "bump2");
      el.classList.add(alt ? "bump2" : "bump");
      alt = !alt;
      if (color) {
        el.style.color = color;
        clearTimeout(colorT);
        colorT = setTimeout(function () { el.style.color = ""; }, 320);
      }
    }
    function pill(text, label, cls) {
      return '<div class="hud-pill' + (cls ? " " + cls : "") + '">' +
             (label ? '<span class="lbl">' + label + "</span>" : "") + text + "</div>";
    }
    /* Both pills are written from the frame loop — `setTime` below runs on
       every tick, and a game is free to call these with an unchanged value —
       so the string is compared before it is assigned. An `innerHTML` write
       reparses the markup, throws away the two nodes, rebuilds them and pulls a
       style pass, a layout and a repaint behind it. Doing that 60 times a
       second for a timer that changes once a second is most of what a timed
       game spent on its HUD: measured with tools/lab/bench-pop.mjs on the
       gameplay window alone (no callouts), orbinity went from 22 ms of style
       and 19 ms of layout per 3 s to vipera's numbers, which has no timer. */
    var shownL = null, shownR = null, lastL = null, lastR = null;
    function setLeft(text, label, cls) {
      lastL = [text, label, cls];
      var html = text == null ? "" : pill(upper(Lang.t(text)), upper(Lang.t(label)), cls);
      if (html === shownL) return;
      shownL = html; $("hud-left").innerHTML = html;
    }
    function setRight(text, label, cls) {
      lastR = [text, label, cls];
      var html = text == null ? "" : pill(upper(Lang.t(text)), upper(Lang.t(label)), cls);
      if (html === shownR) return;
      shownR = html; $("hud-right").innerHTML = html;
    }
    /* A language changed from OPTIONS pauses the round, so the two pills are
       not rewritten by the loop: they hold the English the game last wrote
       until it writes again, which on a label like LIVES can be the whole
       round. Re-running the last call with the new dictionary is the whole
       fix — the arguments are the game's own and are kept untranslated. */
    function relabel() {
      shownL = shownR = null;
      if (lastL) setLeft(lastL[0], lastL[1], lastL[2]);
      if (lastR) setRight(lastR[0], lastR[1], lastR[2]);
    }
    function setTime(sec) {
      if (!CONFIG.hud.timer) return;
      var s = Math.max(0, Math.ceil(sec));
      setRight(s, CONFIG.copy.timeLabel, s <= 5 ? "warn" : "");
    }
    return { setScore: setScore, setScoreNow: setScoreNow, tick: tick, punch: punch,
             setLeft: setLeft, setRight: setRight, setTime: setTime, relabel: relabel,
             score: function () { return target; } };
  })();

  // --- Overlay: the full-frame glow over the game view ---------------------
  /* It held three notification voices once — a toast, a banner, a reward
     badge — and no game called any of them after `Pop` took the loud words
     and `Notify` (below) the informative ones. What is left is the one layer
     that carries no word at all. */
  var Overlay = (function () {
    // Edge glow — hold it on during danger, or pulse it on a milestone.
    /* It is ScreenFx's glow now (packages/shell/screenfx.js): the same call,
       the same colour, alpha, .5 s ease and `ms`, drawn as four 1 px
       gradient strips the compositor stretches along the glass instead of
       an inset box-shadow with 130 px of blur over the whole frame. That
       blur was a repaint of every pixel on every new colour; the strips
       cost less on a CPU rasterizer and no blur pass on a GPU
       (tools/lab/bench-screenfx.mjs). It stands under the HUD with the
       other full-screen effects. The #ov-vignette node of every page.html
       is no longer painted; `?perf=1&off=vig` still takes the glow out. */
    function vignette(color, alpha, ms) { ScreenFx.glow(color, alpha, ms); }

    function clear() {
      ScreenFx.glowOff();                 // its timers with it
      Pop.clear();
    }
    return { vignette: vignette, clear: clear };
  })();

  /* --- Notify: the one voice for INFORMATION ---------------------------

     Two layers write words, and a third place holds the rules:

       Pop     the PLAYER'S ACTION — a word on what they just did and on what
               it did at once, in the scene: a score, a combo, a hit, a
               mistake as it happens, a power fired, the state that action
               left behind ("Shield down", "Wounded").
       Notify  an EVENT the player did not make — the camp's day, a boss or a
               wave arriving, the lava surging, overtime; a RECORD beaten
               (Record, below); an action REFUSED that the player tried anyway
               ("Out of reach", "Follow suit", "Not enough coins"); a MECHANIC
               met for the first time (`learn`, below); and anything at all
               said outside a round, on a menu, the map, the village or a card.
       the guide  every RULE, explained (packages/webshell/guide.js). A lesson
               is never a line on screen during play: `learn` names the
               mechanic once and points at its page.

         Notify.say("Taken to the prison", { sub: "Captain · A", kind: "info", icon: "lock" })

       word  the line, in NORMAL case, translated (Lang.t) and shouted here
       sub   the second line: translated, never shouted
       kind  info | gain | good | warn | loss | rare — a colour, nothing more
       icon  a shell piece (coin ticket super xp star sticker trophy), painted
             when the build ships CONFIG.shellArt, or a pictogram (info warn
             lock unlock heart user check x hourglass sparkles eye trash).
             Default: the kind's own. `null`, or a name not listed here,
             draws the kind's dot in the same slot, so every line aligns.
       key   what two notices are compared on; default word + sub
       hold  ms fully readable, when a line needs longer than the house 2.2 s
       guide the id of a page of the game's guide: a tap on the notice opens
             that page — in a round too, which the card pauses — and so does
             its line in the log (packages/webshell/meta.js, the "!" card)
       keep  true: unread until the log is opened, wherever the player goes;
             false: unread only on the screen it was said on. Default: the
             rule under IT KEEPS A LOG, below

         Notify.learn("pot")

       says a MECHANIC once per player — the first round it is met in — and
       never again (`guide:<slug>` in Store, erased with the game's data). The
       id is the guide page that explains it: the notice reads "New: <its
       title>", carries it as its `guide`, and the log opens it — the game
       writes no word for it. The page is marked NEW in the guide at once and
       the notice is PACED (below, `learn`); `mark` is what is remembered
       instead of the id, for a rule told again under a new value (slipdeck's
       pair floor, "floor10"). Returns true when the mechanic was new.

     ONE LOOK, ONE PLACE, ONE RULE FOR A CROWD — chosen in lab/notify.html
     (the `chip` preset, tuned) and written here as constants, because a
     notice that varied per game would be thirteen products again:

       - a CHIP of the wallet band's own family, pinned top-right, under the
         band on a view and under the HUD in a round;
       - newest on top, four at most — a fifth sends the oldest out early;
       - the SAME notice again does not stack: it bumps a ×N counter on the
         one already there and restarts its clock;
       - it slides in from the right edge, shines once, shakes when it is a
         warning or a loss, and a timer line drains under it;
       - it leaves by FLYING INTO the chip it is about (a coin notice into
         the coins) when the web shell has registered one (`target`), and by
         lifting away otherwise;
       - a tap dismisses it and a press holds it — EXCEPT in a round, where
         the layer is pointer-transparent: a notice must never eat the tap
         the game was waiting for. The one exception is a notice that names
         a guide page (`guide`, every `learn`): it stays tappable in a round,
         and the tap opens the guide on that page.

     The one thing a game may say about it: `CONFIG.notify = { round:
     "bottom" }` when its board fills the top of the frame, which docks the
     round's notices over the foot of it instead (motor.css, .dock-bottom).

     It is not cleared on a change of screen: a notice fired as a round ends
     ("Taken to the prison") is exactly the one the next screen must still
     show.

     IT KEEPS A LOG: the last ten notices of the session, newest first,
     already translated and shouted (`history()`), and one listener told when
     it moves (`onLog`). A notice lives 2.2 s, and a player who looked away is
     owed a way to read it again — the web shell's band draws that as its "!"
     chip (packages/webshell/meta.js). A repeat of the notice on top of the log
     bumps its ×N there too, rather than filling the log with one line. It lives over everything but the flying wallet pieces (z 48), so
     the same call reads over a round, a view and a card.

     AND AN ENTRY OF THE LOG IS UNREAD FOR AS LONG AS IT IS NEWS, which is
     what the dot on the "!" says. "Out of reach" still lighting the dot on
     the home, a round later, announces something that is over. So every
     entry has a SCOPE, decided as it is said:

       keep    GENERAL: unread until the log is opened. A notice that names a
               guide page (every `learn`: a new entry of the guide stays
               until it is opened), and, outside a round, what the player was
               GIVEN (kind `gain` or `rare`).
       round   said during a round: an event of that round, a refusal, a
               record. Passed the moment the round is over or left.
       screen  anything else said outside a round (a refusal on a view, a
               confirmation): passed when the player leaves that screen.

     `keep: true | false` on a call overrides the rule. A PASSED entry stays
     in the log, where it can still be read, and lights nothing (`passed` in
     `history()`). The motor passes both scopes on every change of state;
     the web shell passes `screen` when the view on top changes
     (`Notify.pass`, packages/webshell/view.js).
     -------------------------------------------------------------------- */
  var Notify = (function () {
    var HOLD = 2200, IN = 260, OUT = 380, MAX = 4;
    var KIND_ICON = { info: "info", gain: "coin", good: "check", warn: "warn", loss: "x", rare: "sparkles" };
    /* The shell's painted pieces, by the name a caller uses → CONFIG.shellArt. */
    var ART = { coin: "coin", ticket: "ticket", "super": "ticketSuper", xp: "xp",
                star: "star", sticker: "sticker", trophy: "trophy" };
    /* Lucide strokes (assets/motor/lucide), inlined: a notice cannot wait on a
       decode, and a playable ships no shell art at all. */
    var SVG = {
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
      warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
      lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
      unlock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
      heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
      user: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      hourglass: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
      sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>',
      eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
      trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
      coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
      ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
      xp: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
      star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>'
    };
    SVG["super"] = SVG.ticket; SVG.sticker = SVG.sparkles; SVG.trophy = SVG.star;
    /* the guide's book, worn IN THE ICON'S SLOT by a notice that opens a page
       of it — in place of its own icon, so the line keeps one mark */
    var BOOK = '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>';

    var live = [], box = null, raf = 0, last = 0, targetOf = null;
    var LOG_MAX = 10, log = [], logFn = null;

    /* Into the log, newest first. Keyed like a live notice, but only against
       the entry on top: the same line again after something else was said is
       a new event, and the log is read as the order things happened in. */
    function record(key, w, sub, kind, icon, guide, scope) {
      var top = log[0];
      /* said again: news again, on the screen it is said on now */
      if (top && top.key === key) { top.count++; top.at = Date.now(); top.scope = scope; top.passed = false; }
      else {
        log.unshift({ key: key, word: w, sub: sub, kind: kind, icon: icon, guide: guide || null,
                      html: iconHtml(icon, guide), count: 1, at: Date.now(),
                      scope: scope, passed: false });
        if (log.length > LOG_MAX) log.length = LOG_MAX;
      }
      if (logFn) logFn(log.length);
    }
    /* What a notice is news FOR (IT KEEPS A LOG, above). */
    function scopeOf(opt, kind, page) {
      if (page || opt.keep === true) return "keep";
      if (State === "playing") return "round";
      if (opt.keep === false) return "screen";
      return kind === "gain" || kind === "rare" ? "keep" : "screen";
    }
    /* The screen a scope names has been left: its entries are news no more.
       No argument: every bound entry (a change of state). */
    function pass(scope) {
      var moved = false, i, e;
      for (i = 0; i < log.length; i++) {
        e = log[i];
        if (e.passed || e.scope === "keep" || (scope && e.scope !== scope)) continue;
        e.passed = true; moved = true;
      }
      if (moved && logFn) logFn(log.length);
    }

    function host() {
      if (box && box.parentNode) return box;
      var frame = $("frame"); if (!frame) return null;
      box = document.createElement("div");
      box.id = "nt-layer";
      frame.appendChild(box);
      state(State);
      return box;
    }
    /* Every notice carries a mark in the same 32 px slot, so the words of a
       stack — and of the log — start on one line: a name this table does not
       know, or none at all, is the kind's own dot rather than a gap. A notice
       that opens a page of the guide wears the book there instead. */
    function iconHtml(name, page) {
      if (page) return '<span class="nt-ic lu go"><svg viewBox="0 0 24 24" aria-hidden="true">' + BOOK + '</svg></span>';
      var src = name && ART[name] && CONFIG.shellArt && CONFIG.shellArt[ART[name]];
      if (src) return '<span class="nt-ic"><img src="' + src + '" alt=""></span>';
      if (!name || !SVG[name]) return '<span class="nt-ic dot" aria-hidden="true"></span>';
      return '<span class="nt-ic lu"><svg viewBox="0 0 24 24" aria-hidden="true">' + SVG[name] + '</svg></span>';
    }
    function esc(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    /* A stack never jumps: every notice is measured, the DOM changes, and
       each one is played from where it was to where it now is. The frame is
       scaled to the window, so a rect is divided back into design px. */
    function measure() {
      var m = [], i, c;
      for (i = 0; i < box.children.length; i++) {
        c = box.children[i];
        m.push([c, c.getBoundingClientRect().top]);
      }
      return m;
    }
    /* CSS px per design px, read off the frame itself — the same measure the
       wallet's flights use (meta.js, frameXY), so a bezel or a framePad never
       skews it. */
    function px() {
      var f = $("frame"), w = f ? f.getBoundingClientRect().width : 0;
      return w ? w / 720 : 1;
    }
    function play(before) {
      var k = px();
      before.forEach(function (p) {
        var c = p[0]; if (!c.parentNode) return;
        var dy = (p[1] - c.getBoundingClientRect().top) / k;
        if (Math.abs(dy) < 0.5) return;
        c.style.transition = "none";
        c.style.transform = "translateY(" + dy + "px)";
        void c.offsetHeight;
        c.style.transition = "transform .32s cubic-bezier(.2,1,.3,1)";
        c.style.transform = "";
      });
    }

    function tick(t) {
      var dt = last ? Math.min(100, t - last) : 16;
      last = t;
      live.forEach(function (it) {
        if (it.gone || it.held) return;
        it.left -= dt;
        it.bar.style.transform = "scaleX(" + Math.max(0, it.left / it.hold) + ")";
        if (it.left <= 0) leave(it);
      });
      raf = live.length ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    }

    function leave(it, fast) {
      if (it.gone) return;
      it.gone = true;
      var a = it.anim, name = "lift", to = targetOf && targetOf(it.icon);
      if (to && to.getBoundingClientRect().width > 0 && !fast) {
        var k = px();
        var r1 = it.body.getBoundingClientRect(), r2 = to.getBoundingClientRect();
        a.style.setProperty("--nt-fx", ((r2.left + r2.width / 2) - (r1.left + r1.width / 2)) / k + "px");
        a.style.setProperty("--nt-fy", ((r2.top + r2.height / 2) - (r1.top + r1.height / 2)) / k + "px");
        name = "fly";
        setTimeout(function () {
          to.classList.remove("nt-hit"); void to.offsetWidth; to.classList.add("nt-hit");
        }, OUT * 0.9);
      }
      a.style.animation = "nt-out-" + name + " " + (fast ? 160 : OUT) + "ms cubic-bezier(.5,0,.8,.4) forwards";
      setTimeout(function () {
        var before = it.node.parentNode ? measure() : [];
        if (it.node.parentNode) it.node.parentNode.removeChild(it.node);
        var i = live.indexOf(it); if (i >= 0) live.splice(i, 1);
        play(before);
      }, (fast ? 160 : OUT) + 20);
    }

    function say(word, opt) {
      if (Enter.later(function () { say(word, opt); })) return;        // after the entrance
      opt = opt || {};
      if (word == null || word === "" || !host()) return;
      var kind = KIND_ICON[opt.kind] ? opt.kind : "info";
      var w = upper(Lang.t(word)), sub = opt.sub != null && opt.sub !== "" ? Lang.t(opt.sub) : "";
      var key = opt.key || (w + "|" + sub);
      var hold = opt.hold || HOLD, i, it;
      var GD = window.__GUIDE__, page = opt.guide && GD && GD.has(opt.guide) ? opt.guide : null;
      record(key, w, sub, kind, opt.icon === undefined ? KIND_ICON[kind] : opt.icon, page,
             scopeOf(opt, kind, page));

      for (i = 0; i < live.length; i++) {
        it = live[i];
        if (it.gone || it.key !== key) continue;
        it.count++; it.left = it.hold;
        it.n.textContent = "×" + it.count;
        it.n.classList.add("on");
        it.n.classList.remove("punch"); void it.n.offsetWidth; it.n.classList.add("punch");
        return;
      }
      var vis = live.filter(function (x) { return !x.gone; });
      while (vis.length >= MAX) leave(vis.shift(), true);

      var icon = opt.icon === undefined ? KIND_ICON[kind] : opt.icon;
      var node = document.createElement("div"); node.className = "nt";
      var anim = document.createElement("div"); anim.className = "nt-a";
      var body = document.createElement("div"); body.className = "nt-b k-" + kind;
      body.innerHTML = iconHtml(icon, page) +
        '<span class="nt-tx"><b class="nt-w">' + esc(w) + '</b>' +
        (sub ? '<span class="nt-s">' + esc(sub) + '</span>' : '') + '</span>' +
        '<span class="nt-n"></span><span class="nt-sh"></span><span class="nt-bar"></span>';
      anim.style.animation = "nt-in " + IN + "ms cubic-bezier(.2,1.35,.4,1) both";
      anim.appendChild(body); node.appendChild(anim);
      it = { node: node, anim: anim, body: body, key: key, icon: icon, hold: hold, left: hold,
             count: 1, held: false, gone: false,
             n: body.querySelector(".nt-n"), bar: body.querySelector(".nt-bar") };
      /* A notice that names a page of the guide is a way into its rule, on
         every screen and in a round too: the tap opens the guide on that
         page, and the card pauses the round (Modal.open). It says so with
         the guide's book in its icon's slot, as its line in the "!" log does. */
      if (page) body.classList.add("nt-link");
      body.addEventListener("pointerdown", function (e) { e.stopPropagation(); it.held = true; });
      body.addEventListener("pointerup", function (e) {
        e.stopPropagation(); it.held = false; leave(it);
        if (page) GD.open(page);
      });
      body.addEventListener("pointerleave", function () { it.held = false; });
      /* the motor's Input listens for mouseup on the window: a tap on a
         notice is not the game's */
      if (page) body.addEventListener("mouseup", function (e) { e.stopPropagation(); });

      var before = measure();
      box.insertBefore(node, box.firstChild);
      play(before);
      live.push(it);
      if (!raf) raf = requestAnimationFrame(tick);
    }

    function clear() {
      live.forEach(function (it) { if (it.node.parentNode) it.node.parentNode.removeChild(it.node); });
      live = [];
    }
    /* The web shell's hook: which chip a notice about `icon` flies into. */
    function target(fn) { targetOf = fn; }
    /* Called by setState: a round makes the layer pointer-transparent. */
    function state(s) {
      if (!box) return;
      box.classList.toggle("round", s === "playing");
      box.classList.toggle("dock-bottom", !!(CONFIG.notify && CONFIG.notify.round === "bottom"));
    }

    /* The log, as copies: { word, sub, kind, icon, guide, html, count, at,
       passed }, the newest first. `html` is the notice's own icon, ready to
       draw; `passed` says the screen it was news on has been left. */
    function history() {
      return log.map(function (e) {
        return { word: e.word, sub: e.sub, kind: e.kind, icon: e.icon, guide: e.guide,
                 html: e.html, count: e.count, at: e.at, passed: e.passed };
      });
    }
    function onLog(fn) { logFn = fn; }

    /* A MECHANIC, NAMED ONCE PER PLAYER. Every game had its own memory for
       this — once a round, once a session, once ever, under six Store keys —
       and a player told the same lesson every round stops reading notices.
       One key per game, one mark per id, kept until OPTIONS erases the game.

       THE GUIDE'S PAGE IS THE WORDS. `Notify.learn(id)` names no word of its
       own: the notice reads "New: <the page's title>", one line of the motor
       for every game, so a discovery is written ONCE — as its page — and
       never again as a notice's line and sub. A game that still passes a
       word is heard only where there is no guide to read it from (a
       playable).

       AND IT IS PACED, because a first round meets a dozen things at once
       and a stack of notices is a wall nobody reads. Learning marks the page
       NEW in the guide (a tag on its row, a count on the round's book) at
       once; the NOTICE waits in a queue that a round lets out:

         - nothing in the first LEARN_QUIET s after the entrance has landed,
         - one at a time, LEARN_GAP s of round apart,
         - LEARN_MAX a round.

       What the round did not let out is said ONCE as it ends — the page
       itself when one is left, "N pages to read in the guide" when several are —
       and none of it is lost: the pages stay NEW until they are read. The
       clock is the round's own (`tick`, from the frame pipeline), so a card,
       a pause or a hit-stop holds it. */
    var LEARN_QUIET = 5, LEARN_GAP = 10, LEARN_MAX = 2, LEARN_HOLD = 3200;
    var queue = [], roundT = 0, lastT = -1e9, shown = 0, inRound = false, flushT = 0;
    var freshFns = [];

    function learnKey() { return "guide:" + (CONFIG.slug || "game"); }
    function freshKey() { return "guideNew:" + (CONFIG.slug || "game"); }
    function learnt() { var s = Store.get(learnKey(), null); return s && typeof s === "object" ? s : {}; }
    /* The pages learnt and not read yet: { id: 1 }. */
    function fresh() { var s = Store.get(freshKey(), null); return s && typeof s === "object" ? s : {}; }
    function setFresh(s) {
      Store.set(freshKey(), s);
      for (var i = 0; i < freshFns.length; i++) freshFns[i]();
    }
    /* The guide calls this when a page is painted: read, it is NEW no more. */
    function read(id) { var s = fresh(); if (!s[id]) return; delete s[id]; setFresh(s); }
    /* The guide's "mark all as read": every page NEW no more, at once — and
       the discoveries still waiting to be said are dropped with them, since a
       notice naming a page as new would name one the player has just put away. */
    function readAll() {
      var keep = [], i, any = false, s = fresh();
      for (i = 0; i < queue.length; i++) if (queue[i].word != null) keep.push(queue[i]);
      queue = keep;
      for (i in s) if (s.hasOwnProperty(i)) { any = true; break; }
      if (any) setFresh({});
    }
    function onFresh(fn) { freshFns.push(fn); }

    function guideTitle(id) {
      var GD = window.__GUIDE__;
      return GD && GD.title ? GD.title(id) : null;
    }

    function learn(id, word, opt) {
      opt = opt || {};
      var s = learnt(), mark = opt.mark || id;      // `mark`: a rule told again under a new value
      if (s[mark]) return false;
      s[mark] = 1; Store.set(learnKey(), s);
      if (guideTitle(id) != null) {
        var f = fresh(); f[id] = 1; setFresh(f);
        queue.push({ id: id });
      } else if (word) {
        queue.push({ id: id, word: word, sub: opt.sub });
      } else return true;
      /* Outside a round nothing ticks: the queue is let out on the next turn
         of the event loop — unless a round is being set up right now (a
         game's reset() learns before the state turns to "playing"), in which
         case the round's own clock takes it. */
      if (!flushT) flushT = setTimeout(function () {
        flushT = 0;
        if (State !== "playing" && !Enter.active()) flush();
      }, 0);
      return true;
    }

    /* One queued notice, said. */
    function tell(q) {
      var title = q.word == null ? guideTitle(q.id) : null;
      if (q.word == null && title == null) return;
      say(title != null ? Lang.t("New: {title}").replace("{title}", title) : q.word,
          { sub: title != null ? "" : q.sub, kind: "rare", icon: "sparkles",
            key: "learn:" + q.id, hold: LEARN_HOLD, guide: q.id });
    }
    /* Whatever is left, in one notice. */
    function flush() {
      var left = queue; queue = [];
      if (left.length === 1) tell(left[0]);
      else if (left.length > 1) {
        say(Lang.t("{n} pages to read in the guide").replace("{n}", left.length),
            { kind: "rare", icon: "sparkles", key: "learn:*", hold: LEARN_HOLD, guide: "*" });
      }
    }
    /* The round's clock: called by the frame pipeline while the world turns
       (packages/engine/bootstrap.js), never during the entrance or a pause. */
    function roundTick(dt) {
      roundT += dt;
      if (!queue.length || roundT < LEARN_QUIET || roundT - lastT < LEARN_GAP || shown >= LEARN_MAX) return;
      shown++; lastT = roundT;
      tell(queue.shift());
    }
    function roundState(s) {
      /* A change of state is a screen left: what was news on it is passed —
         BEFORE the round's last discoveries are said, which are the guide's
         and stay (`flush`). */
      pass();
      if (s === "playing") { inRound = true; roundT = 0; lastT = -1e9; shown = 0; return; }
      if (inRound) { inRound = false; flush(); }
    }

    function unlearn() {
      Store.del(learnKey()); Store.del(freshKey()); queue = [];
      for (var i = 0; i < freshFns.length; i++) freshFns[i]();
    }

    return { say: say, clear: clear, target: target, state: state,
             history: history, onLog: onLog, pass: pass, learn: learn, learnt: learnt, unlearn: unlearn,
             tick: roundTick, round: roundState, fresh: fresh, read: read, readAll: readAll, onFresh: onFresh };
  })();

  /* --- Record: the best score, beaten while it happens --------------------

     A record is said ONCE a round, the moment the HUD score passes the best
     one — a Notify, because the player did not do it in a gesture: a round
     did it. `arm(best)` is called as a round starts, with the game's best
     score (bootstrap.js, startGame); the level layer re-arms it with the
     level's own best (packages/webshell/levels.js), because a board of thirty
     levels has thirty records. A best of 0 is no record yet: a first round
     beats nothing. */
  var Record = (function () {
    var best = 0, said = true;
    function arm(v) { best = Math.max(0, Math.round(v || 0)); said = best <= 0; }
    function check(v) {
      if (said || State !== "playing" || !(v > best)) return;
      said = true;
      var n = Number(best).toLocaleString(Lang.code() === "fr" ? "fr-FR" : "en-US");
      Notify.say("New record", { sub: Lang.t("Previous: {n}").replace("{n}", n), kind: "gain", icon: "trophy", key: "record" });
    }
    return { arm: arm, check: check };
  })();

  /* --- Coach: the first gestures, shown on the board itself --------------

     A player who has never played is dropped straight into level 1 (the web
     shell's first launch, menu.js 4c). A card explaining the gesture over a
     frozen round was one more thing to read and close before playing, and
     players left on it. So a game that declares its first gestures gets them
     COACHED instead: the board dims a little, a ring pulses where the finger
     should go and the hand (a mouse cursor on a desk) acts the gesture, again
     and again, until the player does it. No word at all: the hand says it.

     The game says WHAT and WHERE, as a list of steps (`Game.coach()`):

         { gesture: "tap" (default) | "hold" | "drag" | "swipe" | "look",
           at:     function () → { x, y }, design px, read every frame: where
                   the finger lands,
           to:     function () → { x, y }, where a drag or a swipe ends,
           path:   function (u) → { x, y }, u from 0 to 1: a drag that is not a
                   straight line (a turn round a dial); it stands for at and to,
           also:   function () → { x, y } of a second thing the gesture is
                   about (the marble an arrival is moved for): the clearing in
                   the dim holds both (optional),
           begin:  function () called once, as the step becomes the current
                   one: where a game notes what it counts from (optional),
           wait:   seconds the round is left running before the step may show,
                   so the player sees what moves on its own (optional),
           when:   function () → true once the step can be played (optional),
           hit:    function (p) → true if this press is the one asked for
                   (optional: any press counts),
           done:   function () → true once the game saw the action (optional:
                   without it, a press and its release end the step),
           freeze: true to hold the world (Loop.rate 0) while it waits, or a
                   number, the rate it is slowed down to,
           time:   how long a "look" stays, seconds (1.6),
           within: seconds after which a step that never found its moment is
                   dropped, for one the round may not offer (optional) }

     `tap` presses and lifts; `hold` presses and stays down while the ring
     charges; `drag` carries the finger from `at` to `to` slowly along a
     dotted line; `swipe` flicks it there. `look` asks for nothing: the ring
     alone goes round what just happened (a ball on its way to a monster, an
     orb met by the shield) for `time` seconds or until `done`, follows it as
     `at` moves, and lets every press through. An `at` that has nothing to
     point at answers null, and the step hides. A step may come long after the
     one before it (a fight met halfway through a dungeon): `when` keeps it
     waiting, hidden, for as long as the round lasts.

     The shell says WHEN: after the round's entrance, while the loop turns
     (a card over the round hides it), one step at a time. The hand goes the
     moment the finger lands and comes back if the action was not the one
     asked for. `start(steps, { shown, end })`: `shown` fires once, the first
     time the hand is on screen; `end` once, when the last step is done or
     the round has left. A playable never starts it. */
  var Coach = (function () {
    var layer = null, at = null, line = null, steps = [], i = 0, raf = 0, opts = {};
    var pressed = false, frozen = false, seen = false, key = "", bound = false;
    var inRound = false, keys = null, byKey = false, cur = [];
    var hand = null, t0 = 0, tip = null, ax = 0, ay = 0, adx = 0, ady = 0;
    var curve = null, route = null, ran = 0, looked = 0, last = 0, met = false;

    function build() {
      if (layer) return;
      /* Over the frame and not in #overlay: a game's own DOM (a hero's
         card, a hand of cards) stands above the overlay, and the hand must
         be seen on it (z-index in motor.css, COACH). */
      var host = document.getElementById("frame");
      if (!host) return;
      layer = document.createElement("div");
      layer.id = "coach";
      layer.className = "desk-mouse";          // the demo's cursor rules (motor.css)
      line = document.createElement("div");
      line.className = "coach-line";
      curve = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      curve.setAttribute("class", "coach-curve");
      curve.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "polyline"));
      at = document.createElement("div");
      at.className = "coach-at";
      var ring = document.createElement("div");
      ring.className = "coach-ring";
      ring.innerHTML = "<span></span><span class=\"d2\"></span>";
      var end = document.createElement("div");
      end.className = "coach-end";
      hand = document.createElement("div");
      hand.className = "demo-hand";
      var art = CONFIG.shellArt && CONFIG.shellArt.hand;
      if (art) hand.style.backgroundImage = 'url("' + art + '")';
      var cursor = document.createElement("div");
      cursor.className = "demo-cursor";
      hand.appendChild(cursor);
      keys = document.createElement("div");
      keys.className = "coach-keys";
      at.appendChild(ring);
      at.appendChild(end);
      at.appendChild(hand);
      at.appendChild(keys);
      layer.appendChild(line);
      layer.appendChild(curve);
      layer.appendChild(at);
      host.appendChild(layer);
    }

    /* `freeze: true` holds the world (Loop.rate 0); `freeze: "music"` holds
       the bed and its clock with it, for a game graded on the beat
       (chainring) — the music stops dead and starts again where it was.
       A function is asked every frame, so a step can show its hand first and
       hold the world only at the instant the move is due. */
    var audio = false;
    function freeze(on) {
      on = !!on && on;
      if (on === frozen) return;
      frozen = on;
      Loop.rate(!on ? 1 : typeof on === "number" ? on : 0);
      var m = on === "music";
      /* Not given back under a card: the card paused the bed itself, and
         its own resume is the one that brings it back. */
      if (m !== audio) { audio = m; if (m || Loop.live()) Music.hold(m); }
    }

    /* THE KEYS, on a desk: what the same step is played with on a
       keyboard, pressed beside the cursor in time with its click. A step
       names them (`keys: ["right"]`, arcider's tilt) or they come from the
       game's own desk legend (Demo.rows): SPACE for a tap or a hold, the
       arrow of a swipe's direction — only a key that legend lists, since a
       key it does not is a key the round does not read. */
    function keysOf(s, g, dx, dy) {
      if (s.keys) return s.keys;
      var rows = Demo.rows(), have = {}, r, j, dir;
      for (r = 0; r < rows.length; r++) {
        for (j = 0; j < (rows[r].keys || []).length; j++) have[rows[r].keys[j]] = true;
      }
      if (g === "tap" || g === "hold") return have.space ? ["space"] : [];
      if (g === "swipe") {
        dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
        return have[dir] ? [dir] : [];
      }
      return [];
    }
    function dressKeys(list, x, y) {
      keys.innerHTML = "";
      keys.style.display = list.length ? "" : "none";
      if (!list.length) return;
      var or = document.createElement("span");
      or.className = "coach-or";
      or.textContent = upper(Lang.t("or"));
      keys.appendChild(or);
      for (var j = 0; j < list.length; j++) {
        var c = document.createElement("span");
        c.className = "demo-key coach-key" + (list[j] === "space" ? " key-wide" : "");
        c.textContent = Demo.label(list[j]);
        keys.appendChild(c);
      }
      // under the cursor, or over the ring where the board ends too soon,
      // and slid sideways to stay inside the frame's margin
      keys.classList.toggle("up", y + 240 > view.h);
      var w = keys.offsetWidth, pad = (CONFIG.layout && CONFIG.layout.safePad) || 26;
      keys.style.marginLeft = Math.round(clamp(x, pad + w / 2, view.w - pad - w / 2) - x) + "px";
    }
    /* A key the bootstrap already turns into a gesture (SPACE for a tap
       game, the arrows of a swipe game) reaches the coach as that gesture;
       any other key of the step is the coach's to hear. */
    function routed(name) {
      if (CONFIG.keyboard === false) return false;
      var demo = CONFIG.intro.demo || "tap";
      if (name === "space") return demo === "tap" || demo === "hold";
      if (demo !== "swipe") return false;
      return name === "left" || name === "right" ||
        (name === "up" && !!CONFIG.swipeUp) || (name === "down" && !!CONFIG.swipeDown);
    }
    function keyName(e) {
      var k = e.key, c = e.keyCode;
      if (e.code === "Space" || k === " " || c === 32) return "space";
      if (k === "ArrowLeft" || k === "a" || k === "A" || c === 37) return "left";
      if (k === "ArrowRight" || k === "d" || k === "D" || c === 39) return "right";
      if (k === "ArrowUp" || k === "w" || k === "W" || c === 38) return "up";
      if (k === "ArrowDown" || k === "s" || k === "S" || c === 40) return "down";
      return "";
    }

    /* The points a curved drag goes through, sampled once a change. */
    var ROUTE_N = 28;
    function sample(s) {
      var out = [];
      for (var j = 0; j <= ROUTE_N; j++) out.push(s.path(j / ROUTE_N));
      return out;
    }
    function along(m) {
      var f = clamp(m, 0, 1) * ROUTE_N, j = Math.min(ROUTE_N - 1, Math.floor(f)), k = f - j;
      return { x: route[j].x + (route[j + 1].x - route[j].x) * k,
               y: route[j].y + (route[j + 1].y - route[j].y) * k };
    }

    /* → true once the step is on screen. */
    function show(s) {
      build();
      var g = s.gesture || "tap", way = g === "drag" && s.path;
      var pt = way ? s.path(0) : s.at && s.at();
      if (!layer || !pt) return false;
      var x = Math.round(pt.x), y = Math.round(pt.y), dx = 0, dy = 0;
      var q = way ? s.path(1) : (g === "drag" || g === "swipe") && s.to ? s.to() : null;
      if (q) { dx = Math.round(q.x) - x; dy = Math.round(q.y) - y; }
      var k = g + "|" + x + "|" + y + "|" + dx + "|" + dy;
      if (way) { q = s.path(0.5); k += "|" + Math.round(q.x) + "|" + Math.round(q.y); }
      var too = s.also && s.also();
      if (too) k += "|" + Math.round(too.x) + "|" + Math.round(too.y);
      if (k !== key) {
        key = k;
        t0 = 0; ax = x; ay = y; adx = dx; ady = dy;
        hand.style.animation = g === "drag" ? "none" : "";
        if (g !== "drag") { hand.style.transform = ""; hand.style.opacity = ""; }
        cur = keysOf(s, g, dx, dy);
        dressKeys(cur, x, y);
        layer.setAttribute("data-g", g);
        at.style.transform = "translate(" + x + "px," + y + "px)";
        at.style.setProperty("--dx", dx + "px");
        at.style.setProperty("--dy", dy + "px");
        route = way ? sample(s) : null;
        layer.classList.toggle("curved", !!route);
        var j, len = Math.sqrt(dx * dx + dy * dy), x0 = Math.min(x, x + dx), x1 = Math.max(x, x + dx),
            y0 = Math.min(y, y + dy), y1 = Math.max(y, y + dy);
        if (route) {
          for (j = 0; j < route.length; j++) {
            x0 = Math.min(x0, route[j].x); x1 = Math.max(x1, route[j].x);
            y0 = Math.min(y0, route[j].y); y1 = Math.max(y1, route[j].y);
          }
          curve.firstChild.setAttribute("points", route.map(function (n) {
            return n.x.toFixed(1) + "," + n.y.toFixed(1);
          }).join(" "));
        }
        if (too) {
          x0 = Math.min(x0, too.x); x1 = Math.max(x1, too.x);
          y0 = Math.min(y0, too.y); y1 = Math.max(y1, too.y);
        }
        line.style.width = len + "px";
        line.style.transform = "translate(" + x + "px," + y + "px) rotate(" + Math.atan2(dy, dx) + "rad)";
        /* The spotlight follows the gesture: a clearing over the press, or
           an ellipse over the whole path of a drag. */
        var dark = "rgba(4,6,16,0) 0, rgba(4,6,16,0) 55%, rgba(4,6,16,.55) 100%";
        layer.style.background = "radial-gradient(" + Math.round((x1 - x0) / 2 + 190) + "px " +
          Math.round((y1 - y0) / 2 + 190) + "px at " +
          Math.round((x0 + x1) / 2) + "px " + Math.round((y0 + y1) / 2) + "px, " + dark + ")";
      }
      layer.classList.add("on");
      if (!seen) { seen = true; if (opts.shown) opts.shown(); }
      return true;
    }
    function hide() { tip = null; if (layer) layer.classList.remove("on"); }

    /* A DRAG is played by script and not by keyframes, so the game can read
       where the finger is at every frame (`Coach.hand()`) and answer it the
       way it answers a real finger — blight's aim follows the hand along its
       slide. The beat is the old keyframes' (2.2 s): the finger comes in,
       presses, slides from `at` to `to`, lifts and goes. */
    var DRAG_T = 2.2;
    function ease(u) { return u * u * (3 - 2 * u); }
    function drag(now) {
      if (!t0) t0 = now;
      var u = ((now - t0) / 1000 % DRAG_T) / DRAG_T, ox = 0, oy = 0, sc = 1, op = 1, down = false, m;
      if (u < 0.12) { m = ease(u / 0.12); ox = 18 * (1 - m); oy = 34 * (1 - m); op = m; }
      else if (u < 0.2) { sc = 1 - 0.06 * ease((u - 0.12) / 0.08); down = u >= 0.16; }
      else if (u < 0.7) {
        m = ease((u - 0.2) / 0.5); ox = adx * m; oy = ady * m; sc = 0.94; down = true;
        if (route) { m = along(m); ox = m.x - ax; oy = m.y - ay; }
      }
      else if (u < 0.8) { m = ease((u - 0.7) / 0.1); ox = adx + 18 * m; oy = ady + 34 * m; sc = 0.94 + 0.06 * m; }
      else { ox = adx + 18; oy = ady + 34; op = u < 0.92 ? 1 - ease((u - 0.8) / 0.12) : 0; }
      hand.style.transform = "translate(" + ox.toFixed(1) + "px," + oy.toFixed(1) + "px) scale(" + sc.toFixed(3) + ")";
      hand.style.opacity = op.toFixed(3);
      tip = { x: ax + ox, y: ay + oy, pressed: down };
    }

    function finish() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      freeze(false);
      var end = opts.end;
      steps = []; opts = {}; pressed = false; byKey = false; cur = [];
      if (layer) {
        var l = layer;
        l.classList.remove("on");
        setTimeout(function () { if (l.parentNode) l.parentNode.removeChild(l); }, 300);
        layer = null; at = null; line = null; curve = null; route = null; keys = null; hand = null; tip = null; key = "";
      }
      if (end) end();
    }

    function next() {
      i++; pressed = false; byKey = false; cur = [];
      freeze(false);
      hide();
      key = "";
      if (i >= steps.length) finish(); else begin();
    }
    function begin() { ran = 0; looked = 0; met = false; if (steps[i].begin) steps[i].begin(); }

    function frame() {
      raf = 0;
      if (!steps.length) return;
      /* The round has left (or never came): the lesson is over. */
      if (State === "playing") inRound = true;
      else if (inRound || State === "end") { finish(); return; }
      var s = steps[i];
      /* A step on screen with the world held keeps its `when`: under a
         time scale of 0 a game's own "ready" flags (a dial at rest, a ball
         in flight) may read differently, and the hand would blink. */
      var live = !Enter.active() && !ending, now = performance.now(), look = s.gesture === "look";
      var turning = live && Loop.live() && !document.hidden;
      if (turning && !frozen) ran += Math.min((now - last) / 1000, 0.05);
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      /* `done` is read whatever `when` says, and before it: the action often
         changes the very state `when` reads (a fight starting, a card leaving
         a hand), and a `when` that picks its target must not pick another
         one between the gesture and its answer. */
      var over = live && s.done && s.done();
      var ok = !over && turning && ran >= (s.wait || 0) && (frozen || pressed || !s.when || s.when());
      if (over) next();
      else if (ok && !pressed && show(s)) {
        met = true;
        freeze(typeof s.freeze === "function" ? s.freeze() : s.freeze);
        if (s.gesture === "drag") drag(now); else tip = null;
        if (look && (looked += dt) >= (s.time || 1.6)) next();
      }
      else {
        hide(); freeze(false);
        /* what was looked at is gone, or an optional step never came */
        if (live && !pressed && ((look && looked && ok) || (s.within && !met && ran > s.within))) next();
      }
      if (steps.length) raf = requestAnimationFrame(frame);
    }

    function bind() {
      if (bound) return;
      bound = true;
      Input.on("down", function (p) {
        if (!steps.length || pressed || !layer || !layer.classList.contains("on")) return;
        var s = steps[i];
        if (s.gesture === "look" || (s.hit && !s.hit(p))) return;
        pressed = true;
        freeze(false);
        hide();
      });
      Input.on("up", function () {
        if (!steps.length || !pressed) return;
        pressed = false;                         // the hand comes back unless...
        if (!steps[i].done) next();              // ...the press was the whole step
      });
      window.addEventListener("keydown", function (e) {
        if (!steps.length || pressed || e.repeat || !layer || !layer.classList.contains("on")) return;
        var n = keyName(e);
        if (!n || routed(n) || cur.indexOf(n) < 0) return;
        pressed = true; byKey = true;
        freeze(false);
        hide();
      });
      window.addEventListener("keyup", function (e) {
        if (!steps.length || !byKey || cur.indexOf(keyName(e)) < 0) return;
        byKey = false; pressed = false;
        if (!steps[i].done) next();
      });
    }

    /* Bound now, while the shell loads and before the bootstrap binds the
       game's own hooks (section 7): a press on a held world must give the
       world back BEFORE the game reads it — a game that refuses input under
       a slowed loop (blight's `closing`) would otherwise refuse the very
       press the hand asked for. Inert while no step runs. */
    bind();

    function start(list, o) {
      if (!list || !list.length) return false;
      steps = list; i = 0; opts = o || {}; pressed = false; seen = false; inRound = false; key = "";
      last = performance.now();
      begin();
      if (!raf) raf = requestAnimationFrame(frame);
      return true;
    }

    return {
      start: start,
      stop: function () { if (steps.length) finish(); },
      active: function () { return steps.length > 0; },
      step: function () { return steps.length ? i : -1; },
      /* where the finger of a drag on screen is, design px, and whether it
         is pressed — null while no drag is shown */
      hand: function () { return tip; }
    };
  })();

  /* --- Pop: comic / manga callouts --------------------------------------
     The loud half of the words: what the player just did and what it did
     at once — score gains, combo milestones, hero beats, a mistake as it
     happens. An event they did not make, a refusal, a record, a mechanic met
     for the first time are Notify's (above), and a rule is the guide's.

         Pop.show("combo", { word: "COMBO x5", sub: "+120", at: "topRight" })

     Every field of a style can be overridden per call:
       word, sub   the copy (uppercased by CSS)
       at          anchor name (see ANCHORS) or { x, y } in design px
       rot         static tilt, degrees
       cls         extra class on the root node, to retint one call from SKIN
       hold        ms the callout stays fully readable between entry and exit.
                   `hold:-1` keeps it until the returned close() is called.
       enter/exit  ms of the entry / exit animation
     Returns { el, close, remove }.

     The full-screen impact of a style (shake / flash / vignette / confetti) is
     delegated to the layers that already own it — Fx and Overlay — so there is
     never a second shake system. Sound stays with the caller: a game knows
     which of its own samples belongs on the beat.

     Design reference and live catalogue: lab/overlay-pop.html
     -------------------------------------------------------------------- */
  var Pop = (function () {
    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

    /* Callouts currently on screen, oldest first, and a hard cap on them. Each
       one owns compositing layers, so a player mashing the screen could
       otherwise stack a dozen and cost the round its framerate. The cap is the
       motor's job: a game should never have to rate-limit its own feedback. */
    var live = [], MAX_LIVE = 4;

    /* Named anchors, expressed as fractions of the Layout band so a callout is
       always clear of the HUD, the CTA bar and the device insets: a 3x5 grid
       (column x row) plus four specials. `at` also takes raw design px. */
    var ANCHORS = {
      // row 1 — just under the HUD
      topLeft:    [.30, .10], top:    [.50, .09], topRight:    [.70, .10],
      // row 2
      upperLeft:  [.32, .26], upper:  [.50, .26], upperRight:  [.68, .26],
      // row 3 — eye level
      left:       [.30, .46], center: [.50, .46], right:       [.70, .46],
      // row 4
      lowerLeft:  [.32, .66], lower:  [.50, .66], lowerRight:  [.68, .66],
      // row 5 — just above the CTA bar
      bottomLeft: [.34, .85], bottom: [.50, .85], bottomRight: [.66, .85],
      // specials
      // Far enough below the HUD band that a word PLUS its sub-line still clears
      // the score and the timer — an anchor is a centre point, not a top edge.
      hudUnder:   [.50, .07],   // hugging the HUD, for discreet callouts
      ctaAbove:   [.50, .97],   // sitting right on top of the CTA bar
      edgeLeft:   [.14, .50],   // vertical manga column, left edge
      edgeRight:  [.86, .50]
    };
    function resolve(at) {
      if (at && typeof at === "object") return at;
      var a = ANCHORS[at] || ANCHORS.center;
      return { x: Layout.left + a[0] * Layout.w, y: Layout.top + a[1] * Layout.h };
    }

    /* Build the word. Every glyph layer is expensive to rasterize — gradient
       face clipped to the text, thick stroke, extrusion — so the word is ONE
       layer unless the style actually needs per-letter nodes: `letters` for a
       staggered drop-in, `vertical` for a manga column. */
    function buildWord(text, st) {
      var w = document.createElement("div"), i, ch, el;
      w.className = "pop-word" + (st.vertical ? " vert" : "");
      if (!st.letters && !st.vertical) {
        el = document.createElement("span");
        el.className = "pop-ltr";
        el.setAttribute("data-t", text);
        el.textContent = text;
        w.appendChild(el);
        return w;
      }
      for (i = 0; i < text.length; i++) {
        ch = text.charAt(i);
        if (ch === " ") { el = document.createElement("span"); el.className = "pop-sp"; }
        else {
          el = document.createElement("span");
          el.className = "pop-ltr";
          el.setAttribute("data-t", ch);
          el.style.setProperty("--i", i);
          el.textContent = ch;
        }
        w.appendChild(el);
      }
      return w;
    }

    function decorNode(kind) {
      var d = document.createElement("div");
      d.className = "pop-d pop-d-" + kind;
      return d;
    }

    /* Four ticks flicked diagonally off the callout's corners. Deterministic
       and mirrored, so repeats read as the same effect; four solid bars are
       cheaper than one masked gradient, and they stay inside the shockwave's
       footprint so the callout never grows past its ring. */
    var DASHES = [
      { tx: -215, ty: -86, rd: -28, dw: 46 },
      { tx:  215, ty: -86, rd:  28, dw: 46 },
      { tx: -203, ty:  90, rd:  30, dw: 38 },
      { tx:  203, ty:  90, rd: -30, dw: 38 }
    ];
    function addDashes(parent) {
      var i, d, s;
      for (i = 0; i < DASHES.length; i++) {
        s = DASHES[i];
        d = document.createElement("div");
        d.className = "pop-d-dash";
        d.style.setProperty("--tx", s.tx + "px");
        d.style.setProperty("--ty", s.ty + "px");
        d.style.setProperty("--rd", s.rd + "deg");
        d.style.setProperty("--dw", s.dw + "px");
        d.style.animationDelay = (i % 2 ? 40 : 0) + "ms";
        parent.appendChild(d);
      }
    }

    // Sparkles orbiting the word, for the celebratory styles.
    function addSparks(parent) {
      var n = 7, i, s, a, r;
      for (i = 0; i < n; i++) {
        s = document.createElement("div");
        s.className = "pop-d-spark";
        a = (i / n) * Math.PI * 2 + 0.4;
        r = 210 + Math.random() * 130;
        s.style.left = (50 + Math.cos(a) * r * 0.07) + "%";
        s.style.top  = (50 + Math.sin(a) * r * 0.12) + "%";
        s.style.setProperty("--s", (34 + Math.random() * 40) + "px");
        s.style.animationDelay = (Math.random() * 0.6) + "s";
        parent.appendChild(s);
      }
    }

    /* The web target's OPTIONS panel can turn the callouts off — some players
       want the screen quiet, and on a slow phone the layer is the one thing
       worth dropping (see the mobile-stutter note in TODO.md). A playable
       leaves it on for its whole life. */
    var enabled = true;
    var measured = {}, measuredN = 0;        // a callout's sizes, by signature (show)

    function show(name, opt) {
      if (!enabled) return null;
      if (Enter.later(function () { show(name, opt); })) return null;   // after the entrance
      opt = opt || {};
      var st = STYLES[name]; if (!st) return null;

      var word = upper(Lang.t(opt.word != null ? opt.word : st.word));
      if (word == null) return null;
      var sub = upper(Lang.t(opt.sub != null ? opt.sub : st.sub));
      var pos = resolve(opt.at != null ? opt.at : st.at);
      var enter = opt.enter != null ? opt.enter : (st.enter || 420);
      var hold  = opt.hold  != null ? opt.hold  : (st.hold == null ? 900 : st.hold);
      var exit  = opt.exit  != null ? opt.exit  : (st.exit  || 340);

      var pop = document.createElement("div");
      pop.className = "pop pop-" + name + (opt.cls ? " " + opt.cls : "");
      // A little jitter keeps repeats from stacking pixel-perfect.
      var px = pos.x + Rand.range(-12, 12), py = pos.y + Rand.range(-10, 10);
      pop.style.top = py + "px";

      var out = document.createElement("div");
      out.className = "pop-out";

      var anim = document.createElement("div");
      anim.className = "pop-anim";
      anim.style.animation = "pop-in-" + st.anim + " " + enter + "ms cubic-bezier(.2,.9,.3,1) forwards";

      // decor behind the word
      var i, decor = st.decor || [];
      for (i = 0; i < decor.length; i++) {
        if (decor[i] === "sparks") { addSparks(anim); continue; }
        if (decor[i] === "dashes") { addDashes(anim); continue; }
        anim.appendChild(decorNode(decor[i]));
      }

      var body = document.createElement("div");
      body.className = "pop-body" + (st.pulse ? " pulse" : "");
      body.style.setProperty("--rot", (opt.rot != null ? opt.rot : (st.rot || 0)) + "deg");
      body.appendChild(buildWord(String(word), st));
      if (sub) {
        var sb = document.createElement("div");
        sb.className = "pop-sub"; sb.textContent = sub;
        body.appendChild(sb);
      }
      anim.appendChild(body);
      out.appendChild(anim);
      pop.appendChild(out);
      $("ov-pops").appendChild(pop);

      // Keep the callout on screen: shrink an over-long word first (offsetWidth
      // is untransformed, i.e. already design px), then pull the anchor in so
      // neither half of a wide word hangs outside the frame.
      /* MEASURED ONCE PER CALLOUT, NOT ONCE PER FIRING. Reading offsetWidth
         on a node that was just appended forces a style pass and a layout of
         the frame, synchronously, inside whatever called show() — and what
         calls it is the tap handler, on the frame a hit already costs the
         most, before its sound has even been asked for. The same word in
         the same style on the same frame measures the same, so the four
         sizes are kept under that signature and a callout a round fires a
         hundred times (a grade, a "Miss") is measured on its first firing
         only. Nothing is kept while a font is still loading, since the next
         measure would differ. */
      var sig = name + "|" + (opt.cls || "") + "|" + word + "|" + (sub || "") + "|" + Layout.w + "|" + Layout.h;
      var mz = measured[sig];
      if (!mz) {
        var ringEl = anim.querySelector(".pop-d-ring");
        mz = { word: body.querySelector(".pop-word").offsetWidth, body: body.offsetWidth,
               ring: ringEl ? ringEl.offsetWidth : 0, h: body.offsetHeight };
        // …nor a measure taken while the layer is not laid out (all zeros).
        if (mz.word > 0 && (!document.fonts || document.fonts.status === "loaded")) {
          if (++measuredN > 300) { measured = {}; measuredN = 1; }
          measured[sig] = mz;
        }
      }
      var wordW = mz.word, maxW = st.vertical ? Layout.w * 0.4 : Layout.w;
      if (wordW > maxW) { body.style.setProperty("--fit", (maxW / wordW).toFixed(3)); wordW = maxW; }
      // The word is not always the widest thing in the callout: a style may put
      // a plate around it (`combo`) or a shockwave behind it, and #ov-pops
      // clips, so an off-centre anchor would slice those off. Measure the body
      // and the ring and fold them into the clamp. Only those two: the soft
      // decors (band, dots, rays, chevrons, stripes) are drawn wider than the
      // frame ON PURPOSE and must keep bleeding off both edges.
      var bodyW = Math.min(Math.max(mz.body, wordW), Layout.w);
      /* Against LAYOUT, not against the frame: the callout is a word the player
         reads, so it answers to the same house margin as everything else the
         motor writes. The cap is half the play band rather than half the frame,
         which is what keeps the two bounds in order — a word as wide as the
         band lands dead centre instead of being pushed against one edge. */
      var half = Math.min(Math.max(bodyW / 2 + 8, mz.ring / 2), Layout.w / 2);
      pop.style.left = clamp(px, Layout.left + half, Layout.right - half) + "px";
      /* The same, down the other axis, and it is the one a WORLD anchor breaks:
         `at: {x, y}` follows an entity, and an entity at the foot of the band
         printed its eulogy below Layout.bottom — half of it on the glass. The
         named anchors resolve inside Layout already and are untouched by this. */
      var halfH = Math.min(mz.h / 2 + 8, Layout.h / 2);
      pop.style.top = clamp(py, Layout.top + halfH, Layout.bottom - halfH) + "px";

      // Full-frame impact, borrowed from the layers that own it. `opt.silent`
      // opts out: the prewarm pass below builds every style while the intro is
      // up, and must not shake, flash, glow the frame edges or drop confetti.
      if (!opt.silent) {
        if (st.shake) Fx.shake(st.shake, st.shakeDur || 0.3);
        if (st.flash) Fx.flash(st.flashCol || "#ffffff", st.flash);
        if (st.vignette) Overlay.vignette(st.vignette, 1, Math.min(st.vignetteMs || 520, enter + Math.max(hold, 0)));
        if (st.confetti) Confetti.burst(st.confetti);
      }

      var handle;
      function remove() {
        var i = live.indexOf(handle);
        if (i >= 0) live.splice(i, 1);
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }
      function close(delay) {
        if (out.getAttribute("data-closing")) return;
        out.setAttribute("data-closing", "1");
        out.style.animation = "pop-out-" + st.anim + " " + exit + "ms ease-in " + delay + "ms forwards";
        later(remove, delay + exit + 60);
      }
      if (hold >= 0) close(enter + hold);

      handle = { el: pop, close: function () { close(0); }, remove: remove,
                 // when this callout is off the screen, so a caller can wait
                 // for the layer to go quiet before it speaks (see pending())
                 until: now() + enter + Math.max(hold, 0) + exit };
      live.push(handle);
      // Over the cap: drop the oldest outright rather than play it out — under a
      // burst it is already faded, and an exit animation costs another frame.
      while (live.length > MAX_LIVE) live[0].remove();
      return handle;
    }

    /* The catalogue. Each entry is one visual language:
         cls is implicit (".pop-<key>")
         anim                 entry/exit pair ("slam" -> pop-in-slam/pop-out-slam)
         enter / hold / exit  default timing in ms; `hold` is what a caller tunes
         decor                layers painted behind the word
         at / rot             default anchor and static tilt
         letters              split the word per glyph (staggered drop-in); off
                              by default because one layer rasterizes far faster
         vertical             manga column, one glyph per line
         shake / flash / vignette / confetti: full-frame impact
       Timings are deliberately tight: a callout that outstays the beat hides the
       gameplay it is celebrating. Lengthen `hold` per call, never by default. */
    var STYLES = {
      // the tiny frequent one, spawned at the impact point
      score:    { anim:"float", enter:240, hold:240, exit:420, decor:[], at:"center", rot:-5 },
      // a mistake AS IT HAPPENS: chain lost, a whiff, a fight lost — and the
      // state it leaves behind ("Shield down"), which is still that action's.
      alert:    { anim:"punch", enter:220, hold:320, exit:220, decor:[], at:"hudUnder", rot:-2 },
      // a scoring milestone: a compact chip with a shockwave, off to one side.
      // This is the one callout a good run fires over and over, so it is built
      // to cost nothing (see .pop-combo and pop-in-chip): no full-frame veil,
      // no clip-path, and a footprint the size of its own text. `ultra` keeps
      // the flash for the moment that really is rare.
      combo:    { anim:"chip", enter:260, hold:520, exit:220, decor:["ring","dashes"],
                  at:"upperRight", rot:-7, shake:4 },
      // a chain staying alive: chevrons pushing the eye sideways
      streak:   { anim:"punch", enter:300, hold:480, exit:240, decor:["chevrons"],
                  at:"left", rot:-7, shake:4 },
      // a comic banner sweeping across the play area
      ribbon:   { anim:"swipe", enter:420, hold:620, exit:320, decor:["band","lines"],
                  at:"upper", shake:5 },
      // poster energy for a big announcement (level up, unlock)
      manifest: { anim:"drop", enter:520, hold:820, exit:320, decor:["dots","band"],
                  at:"center", letters:true, shake:12,
                  vignette:"rgba(214,27,60,.9)", vignetteMs:700 },
      // "you nailed it": gold, sparkles, gentle rays
      perfect:  { anim:"punch", enter:360, hold:620, exit:280, decor:["sparks"],
                  at:"upper", rot:-3, vignette:"rgba(255,190,60,.8)" },
      // the hero moment: rays, chroma, maximum size
      ultra:    { anim:"zoom", enter:440, hold:640, exit:320, decor:["rays"],
                  at:"center", shake:16, flash:0.5, vignette:"rgba(120,70,255,.85)" },
      // a reward sticker
      bonus:    { anim:"drop", enter:380, hold:620, exit:280, decor:["dots"], at:"lower", rot:-4 },
      // hazard tape, blinking for the whole hold
      danger:   { anim:"alarm", enter:240, hold:1100, exit:260, pulse:true, decor:["stripes"],
                  at:"top", vignette:"rgba(255,40,40,.85)", vignetteMs:1100 },
      // the end-of-run peak (its confetti only shows once the end screen is up,
      // since Confetti draws on the end-screen canvas)
      record:   { anim:"drop", enter:620, hold:1500, exit:380, decor:["rays","band","sparks"],
                  at:"center", shake:8, confetti:28 },
      // vertical manga column hugging one edge
      vert:     { anim:"punch", enter:320, hold:560, exit:260, decor:["rays"],
                  at:"edgeRight", rot:4, vertical:true }
    };

    function clear() {
      var i; for (i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      timers = []; live = [];
      for (i = 0; i < floats.length; i++) spare(floats[i]);
      floats.length = 0;                       // the canvas half goes with it
      $("ov-pops").innerHTML = "";
    }

    /* --- the cheap half: a number, in the world, on the canvas -------------

       A callout is a DOM layer and a MOMENT: it is rasterized, capped at four
       live, and it costs something. A "+40" over the brick that was just hit is
       neither — it fires several times a second, it belongs at a point in the
       world rather than at an anchor, and it has to cost nothing. Both are
       words the player reads, so both live here and a game has one notification
       system:

           Pop.show("combo", { word: "CHAIN x5", sub: "+120" })   the beat
           Pop.text(x, y, "+40", { color: "#ffd43b", tier: 1 })    the number

       This half was `Fx.text` until the two were merged. It is still drawn on
       the canvas, inside Fx's render pass (bootstrap.js calls `Pop.tick` next
       to `Fx.update` and `Pop.canvas` between `Fx.render` and `Fx.end`), so it
       still rides the screen shake and still costs one fillText — and it still
       only shows while a round is running, because that is the only time the
       frame pipeline turns.

       opt: { color, size, tier 0..3, vy, life }. `tier` escalates the outline,
       the glow and the gradient. The OPTIONS switch that silences the callouts
       silences these too: they are the same feedback to the player.

       PAINTED ONCE, THEN BLITTED. The look is a stroked word under a blurred
       shadow with a gradient face, and it used to be painted like that on
       every frame of the float's life: a blur pass and a stroked text some
       forty times over, for a string that never changes — the one thing the
       repo forbids a game (no shadowBlur per frame), done by the motor after
       every hit of every game. The word is now painted once into a small
       canvas of its own (bake), at the pixels it is shown at, and a frame
       costs one drawImage; the canvases are kept and reused, so a round of a
       thousand values allocates a handful.                                  */
    var floats = [], spares = [];

    /* A value hangs over the entity that paid it, so the anchor is the world's
       and not the layout's — and an entity at the edge of the play band would
       print its number on the glass. It is clamped into Layout like every other
       word the motor writes, measured ONCE — and in `bake`, on the frame that
       first draws it, not here: this is called from a tap's handler, where
       setting a font on the game's canvas makes the browser resolve the
       document's styles on the spot, behind whatever the same tap has just
       changed in the HUD. `grow` is the headroom the tier scales add on the
       way out (drawText). */
    function text(x, y, str, opt) {
      if (!enabled) return;
      opt = opt || {};
      var size = opt.size || 34, tier = opt.tier || 0;
      var grow = tier >= 2 ? 1.45 : tier >= 1 ? 1.25 : 1.12;
      floats.push({ x: x, y: y, hh: size * 0.5 * grow, tw: 0, grow: grow, cv: null,
        text: String(upper(Lang.t(str))), color: opt.color || "#ffffff",
        size: size, tier: tier, vy: opt.vy == null ? -70 : opt.vy,
        life: opt.life || 0.9, maxLife: opt.life || 0.9 });
    }

    function tick(dt) {
      for (var i = floats.length - 1; i >= 0; i--) {
        var f = floats[i];
        // The rise is what would take it out of the band on the other side.
        f.y = Math.max(Layout.top + f.hh, f.y + f.vy * dt);
        f.vy *= 0.9; f.life -= dt;
        if (f.life <= 0) { spare(f); floats.splice(i, 1); }
      }
    }
    // A float's canvas goes back to the pile; a dozen is more than a frame ever shows.
    function spare(f) {
      if (!f.cv) return;
      if (spares.length < 12) spares.push(f.cv); else freeCanvas(f.cv);
      f.cv = null;
    }

    function canvas() {
      for (var i = 0; i < floats.length; i++) drawText(floats[i]);
    }

    /* The word as it looks, painted once: outline, glow, face. `k` is the
       device pixels per design pixel at the float's biggest scale, so the
       blit never magnifies it. The glow is a shadowBlur — here, once. */
    function bake(fl) {
      var blur = fl.tier >= 3 ? 22 : fl.tier >= 2 ? 16 : fl.tier >= 1 ? 12 : 4;
      var lw = Math.max(4, fl.size * 0.17), pad = Math.ceil(blur * 1.5 + lw);
      var font = "900 " + fl.size + "px -apple-system,Segoe UI,Roboto,sans-serif";
      var cv = spares.pop() || document.createElement("canvas"), g = cv.getContext("2d");
      // Measured on the sprite's own context, then held inside the play band.
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = font;
      fl.tw = g.measureText(fl.text).width;
      var hw = fl.tw * 0.5 * fl.grow;
      fl.x = clamp(fl.x, Layout.left + hw, Layout.right - hw);
      fl.y = clamp(fl.y, Layout.top + fl.hh, Layout.bottom - fl.hh);
      var w = Math.ceil(fl.tw) + pad * 2, h = Math.ceil(fl.size * 1.3) + pad * 2;
      var k = (view.dpr || 1) * fl.grow, pw = Math.ceil(w * k), ph = Math.ceil(h * k);
      if (cv.width < pw || cv.height < ph) { cv.width = Math.max(cv.width, pw); cv.height = Math.max(cv.height, ph); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(k, 0, 0, k, w / 2 * k, h / 2 * k);
      g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      g.font = font;
      g.shadowColor = fl.tier >= 3 ? "#ff44ff" : fl.tier >= 2 ? "#ffaa00" : fl.tier >= 1 ? "#22ccff" : "rgba(0,0,0,.7)";
      /* A blur is in the canvas's own pixels, whatever the transform: the
         sprite is `grow` times the size the value is born at, so the blur is
         too, and the glow is as wide on screen as when it was painted live. */
      g.shadowBlur = blur * fl.grow;
      g.lineWidth = lw;
      g.strokeStyle = fl.tier >= 3 ? "rgba(80,0,80,.8)" : "rgba(0,0,0,.75)";
      g.strokeText(fl.text, 0, 0);
      g.shadowBlur = 0; g.shadowColor = "rgba(0,0,0,0)";
      if (fl.tier >= 1) {
        var gr = g.createLinearGradient(0, -fl.size * 0.5, 0, fl.size * 0.5);
        if (fl.tier >= 3)      { gr.addColorStop(0, "#ffffff"); gr.addColorStop(.3, "#ff88ff"); gr.addColorStop(.7, "#ff00cc"); gr.addColorStop(1, "#ffbb00"); }
        else if (fl.tier >= 2) { gr.addColorStop(0, "#ffffff"); gr.addColorStop(.4, "#ffe060"); gr.addColorStop(1, "#ff7700"); }
        else                   { gr.addColorStop(0, "#e8f8ff"); gr.addColorStop(1, fl.color); }
        g.fillStyle = gr;
      } else { g.fillStyle = fl.color; }
      g.fillText(fl.text, 0, 0);
      fl.cv = cv; fl.sw = w; fl.sh = h; fl.pw = pw; fl.ph = ph;
    }

    function drawText(fl) {
      if (!fl.cv) bake(fl);
      var t = fl.life / fl.maxLife;
      var pop = t > 0.85 ? (1 - t) / 0.15 : 1;                 // quick pop-in
      var scale = 1 + (1 - t) * (fl.tier >= 2 ? 0.45 : fl.tier >= 1 ? 0.25 : 0.12);
      var dw = fl.sw * scale, dh = fl.sh * scale;
      ctx.globalAlpha = clamp(Math.min(1, t * 2.2) * pop, 0, 1);
      ctx.drawImage(fl.cv, 0, 0, fl.pw, fl.ph, fl.x - dw / 2, fl.y - dh / 2, dw, dh);
      ctx.globalAlpha = 1;
    }

    /* Rasterizing a style for the first time costs 50-80 ms (gradient text,
       clip-paths, masks). That must never land on a milestone frame, so every
       style is built once — hidden, one per animation frame — while the intro is
       up and nothing is being played. Idempotent and self-cancelling. */
    var warmed = false;
    function prewarm() {
      if (warmed) return;
      warmed = true;
      var keys = [], k;
      for (k in STYLES) if (STYLES.hasOwnProperty(k)) keys.push(k);
      var i = 0;
      function step() {
        if (i >= keys.length) return;
        // Not visibility:hidden — an invisible layer is never rasterized, which
        // is the whole point of the pass. Near-zero opacity still paints.
        var h = show(keys[i++], { word: "WARM UP", sub: "0", hold: 0, enter: 1, exit: 1, silent: true });
        if (h) h.el.style.opacity = "0.004";
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    /* How long the callout layer is still busy, in ms — 0 when it is already
       quiet. A caller that must not talk over the game (the level layer's
       three-star finish lands on the same frame as the game's own hero
       callout) waits this out instead of guessing a delay. */
    function pending() {
      var t = now(), i, ms = 0;
      for (i = 0; i < live.length; i++) ms = Math.max(ms, live[i].until - t);
      return Math.max(0, ms);
    }

    return {
      show: show, text: text, tick: tick, canvas: canvas, pending: pending,
      clear: clear, prewarm: prewarm, styles: STYLES, anchors: ANCHORS,
      setEnabled: function (v) { enabled = !!v; if (!enabled) clear(); },
      isEnabled: function () { return enabled; }
    };
  })();

  /* --- Art: the game's painted screens ------------------------------------

     `CONFIG.art` is injected by tools/build/build.mjs out of `assets/image/embed/`,
     one key per file, and a game declares nothing to get it — the file name is
     the declaration (see tools/lab/encode-art.mjs). Three roles reach the
     shell:

       backgroundPhone   the painting behind the intro and the end screen, and
                         — only for a game that asks with `CONFIG.sceneArt` —
                         behind the round as well. It is off by default because
                         most of the thirteen gameplays are balanced against the
                         flat ground their SKIN paints, and a picture under the
                         world is a contrast regression in those. A game whose
                         world reads over a scene opts in; see `dressFrame`.
       title             the logotype, which replaces BOTH the app icon and the
                         CSS #intro-title. The image goes inside the title node
                         rather than beside it, so the webshell — which wraps
                         that node to make the title breathe — needs no branch.
       character*        the three faces of the end screen.

     Everything here is a no-op when a game ships no art, which is what lets
     the template and any future game boot with an empty `CONFIG.art`. */
  var Art = (function () {
    var art = CONFIG.art || {};

    /* WHICH PICTURE IS "THE SCENE". Twelve games ship one painting and it is
       `backgroundPhone`; a game whose scene changes per band of the climb
       ships one per band instead (`<slug>-background-phone-<name>.webp` ->
       `backgroundPhoneBlue`, games/echomaze), and then there is no plain key
       at all. The FIRST variant is the default the screens are dressed with,
       alphabetically — the same one the builder is left with when it strips
       the other four out of a playable (tools/build/build.mjs, SCENE_SET), so
       the two agree without a manifest key to keep in step. `Art.backdrop`
       below is what a game moves it to for the band it is playing. */
    function defaultScene() {
      if (art.backgroundPhone) return "backgroundPhone";
      var keys = [], k;
      for (k in art)
        if (art.hasOwnProperty(k) && k.indexOf("backgroundPhone") === 0) keys.push(k);
      return keys.length ? keys.sort()[0] : null;
    }
    var baseKey = defaultScene();      // the game's own scene: the intro's, and the map's
    var bandKey = baseKey;             // the band's, which only the end screen and a
                                       // `CONFIG.sceneArt` round follow
    function sceneSrc() { return bandKey ? art[bandKey] : null; }

    /* The painted layer, as the first child of a screen: `.screen-art` paints
       the picture and its own scrim (motor.css), and the marker class on the
       screen is what tells the stylesheet to drop the flat tint it used to
       need. Inserting it from here rather than from page.html is deliberate:
       the markup is one file per game, thirteen copies plus the template, and
       a layer nothing configures does not belong in any of them. */
    function dress(screenId) {
      if (!sceneSrc()) return;
      var screen = $(screenId);
      if (!screen || screen.querySelector(".screen-art")) return;
      var layer = document.createElement("div");
      layer.className = "screen-art";
      layer.style.backgroundImage = "url(" + sceneSrc() + ")";
      screen.insertBefore(layer, screen.firstChild);
      screen.classList.add("has-art");
    }

    /* The same painting behind the ROUND, for a game that sets
       `CONFIG.sceneArt`. `games/chainring`, `games/slipdeck`,
       `games/marshmelt` and `games/radiam` are the four: each of them painted
       its own decorative ground — a radial gradient, a felt fill, a
       pre-rendered cavern, a wall of gears embedded as a JPEG — and the scene
       replaces exactly that. radiam is the one with a scene PER BAND, so
       `backdrop` below moves the round's picture as well as the end screen's.

       IT IS A CSS LAYER BEHIND THE CANVAS, NOT A drawImage. Blitting a full
       720x1280 picture every frame is ~2.7 Mpixel on a 3x phone, for a
       backdrop that never changes; as a layer the compositor holds it and the
       per-frame cost is zero. The price is that it does not ride `Fx.shake`,
       which transforms the canvas context — a still backdrop under a shaking
       world is the normal way this looks, and `Fx.flash` still covers it
       because the flash is painted on the canvas above.

       A game that opts in must stop painting its own opaque ground, or there
       is nothing to see through: that is what `Art.scene()` is for. It also
       means the SKIN's `html, body` gradient is the fallback for free — with no
       artwork on disk, `scene()` is false and the game paints as it always did. */
    function dressFrame() {
      if (!CONFIG.sceneArt || !sceneSrc()) return false;
      var frame = $("frame");
      if (!frame) return false;
      if (!frame.querySelector(".frame-art")) {
        var layer = document.createElement("div");
        layer.className = "frame-art";
        layer.style.backgroundImage = "url(" + sceneSrc() + ")";
        frame.insertBefore(layer, frame.firstChild);
      }
      return true;
    }

    /* The logotype. `alt` carries the title so the screen still reads to a
       screen reader and to a browser with images off, and the `art` class
       neutralizes the SKIN's text treatment: every one of them paints the
       title with a gradient clipped to its glyphs, which has no glyphs to
       clip once the node holds a picture, but the font metrics would still
       leave an empty line box behind the image. */
    function titleImage() {
      if (!art.title) return false;
      var node = $("intro-title");
      if (!node) return false;
      var img = document.createElement("img");
      img.className = "art-title";
      img.src = art.title;
      img.alt = CONFIG.title;
      node.textContent = "";
      node.appendChild(img);
      node.classList.add("art");
      return true;
    }

    /* Which face the end screen wears. The star count is the one verdict every
       game already hands the motor on `endRound`, so this works for all
       thirteen without a line of game code: a round worth no star is the only
       loss, 1 or 2 is a pass, 3 is the run the player wanted. A game that
       passes `stars: null` has no verdict to read, and gets the neutral face. */
    function faceFor(stars) {
      if (stars == null) return art.characterNeutral;
      if (stars >= 3) return art.characterHappy;
      if (stars >= 1) return art.characterNeutral;
      return art.characterSad;
    }

    /* The character node lives in the end screen from boot, empty and hidden,
       so a round ending only swaps a `src` — decoding a 40 KB WebP in the
       middle of the reveal would drop the frame the title slams in on. */
    function buildCharacter() {
      if (!art.characterNeutral && !art.characterSad && !art.characterHappy) return;
      var screen = $("screen-end");
      if (!screen || $("eo-char")) return;
      var img = document.createElement("img");
      img.id = "eo-char";
      img.alt = "";
      /* Right after the confetti canvas: the end screen paints its children in
         document order at the same z-index, so everything the reveal writes —
         title, score, stars, rows, buttons — lands on top of the character
         instead of under it. */
      screen.insertBefore(img, screen.firstChild.nextSibling);
    }

    /* THE FACE STANDS BEHIND THE COLUMN. Centred on the bottom edge, big and
       turned down to a third of its strength (motor.css, #eo-char), it is the
       screen's backdrop rather than a figure beside it: it rises alone, as the
       first beat of the reveal, and everything written after it paints over
       it. Chosen in lab/end-screen.html — it replaced a corner figure that
       arrived at twice its size and shrank one step per beat. */
    function showCharacter(stars) {
      var img = $("eo-char");
      if (!img) return;
      var src = faceFor(stars);
      if (!src) { img.classList.remove("show"); return; }
      if (img.getAttribute("src") !== src) img.src = src;
      img.classList.remove("show");

      /* One frame later, so the class change is a transition and not the
         element's first paint — a replay has to see it arrive again. */
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { img.classList.add("show"); });
      });
    }

    function hideCharacter() {
      var img = $("eo-char");
      if (img) img.classList.remove("show");
    }

    var onScene = false;

    /* MOVE THE SCENE. A game with one painting per band calls this from
       `reset()` with the band's key, next to the `Music.play` that moves the
       bed with it — the END SCREEN and, for a `CONFIG.sceneArt` game, the
       round itself then wear the scene of the band just played, so the picture
       turns over exactly where the music does.

       The INTRO is deliberately left where it is, and with it the web menu
       (which reuses that layer) and the level map (which reads the key back):
       those screens belong to the game and not to a level, and a menu that
       took the colour of whichever band was last played would be a different
       game every visit. An unknown key is ignored rather than clearing the
       screen, so a playable — which ships the first scene alone — keeps its
       picture when the game asks for a band it does not carry. */
    function backdrop(key) {
      if (!key || !art[key] || key === bandKey) return;
      bandKey = key;
      var end = $("screen-end"), layer = end && end.querySelector(".screen-art");
      if (layer) layer.style.backgroundImage = "url(" + art[key] + ")";
      var frame = $("frame"), fl = frame && frame.querySelector(".frame-art");
      if (fl) fl.style.backgroundImage = "url(" + art[key] + ")";
    }

    return {
      has: function (key) { return !!art[key]; },
      src: function (key) { return art[key] || null; },
      /* The game's OWN scene — the one the intro, the web menu and the level
         map wear. It is the default one whatever band `backdrop` has moved the
         end screen to, because none of those three screens belongs to a level. */
      sceneKey: function () { return baseKey; },
      backdrop: backdrop,
      /* True when the painted scene is behind the world, i.e. the game must
         NOT paint its own opaque ground this frame. Read it in render(). */
      scene: function () { return onScene; },
      dress: dress, titleImage: titleImage, buildCharacter: buildCharacter,
      showCharacter: showCharacter, hideCharacter: hideCharacter,
      dressFrame: function () { onScene = dressFrame(); return onScene; }
    };
  })();


  /* --- Cross: the way out of a card, on its top-right corner --------------

     The top-right corner of a card is where a thumb looks for the way out,
     so that is what stands there and nothing else does (motor.css, CARD,
     `.mt-x`). One node for every card there is: the web shell's modal builds
     it for a card that can simply be put away (packages/webshell/view.js),
     and a game whose own sheet is a card over its round asks for the same
     one, so the two can never be told apart.

       Cross.node(fn)        the button; `fn`, if given, is its click
       Cross.add(card, fn)   the same, placed as the card's first child
                             (a card already wearing one keeps it)
       Cross.corner(layer, fn)  the same in the FRAME's top-right corner,
                             for a layer whose card has no plate (an object
                             standing on a veil has no corner of its own)

     A game writes no line saying how its card closes: the cross says it. A
     tap on it never reaches what is under the card. */
  var Cross = (function () {
    var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" ' +
      'stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    function node(fn) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mt-x";
      /* painted where the build carries the shell's button pictograms
         (CONFIG.shellArt, web target), the stroke otherwise */
      var art = CONFIG.shellArt && CONFIG.shellArt.btnClose;
      b.innerHTML = art ? '<img class="btn-art" alt="" draggable="false" src="' + art + '">' : SVG;
      b.setAttribute("aria-label", Lang.t("Close"));
      if (fn) {
        /* the press is the card's, never the round's under it */
        b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
        b.addEventListener("click", function (e) { e.stopPropagation(); fn(e); });
      }
      return b;
    }
    function add(card, fn) {
      for (var c = card.firstChild; c; c = c.nextSibling) {
        if (c.classList && c.classList.contains("mt-x")) return c;
      }
      var b = node(fn);
      card.insertBefore(b, card.firstChild);
      return b;
    }
    function corner(layer, fn) {
      var b = node(fn);
      b.classList.add("corner");
      layer.appendChild(b);
      return b;
    }
    return { node: node, add: add, corner: corner };
  })();


  /* --- Decor: the game's own objects, scattered over the screens ----------

     `assets/image/embed/<slug>-decor-NN.webp` reaches CONFIG.art like every other
     piece of artwork, and NO GAME NAMES ONE: the pool is every key whose name
     starts with `decor`, so dressing a game is adopting four cuts out of its
     own object sheet and nothing else —
     `tools/lab/cut-objects.mjs <slug>-object-<name> --adopt 1,4 --as decor`.

     WHAT IT DRESSES. The end screen from here; the web menu's panels, the
     pause card and the level map from packages/webshell through the web
     handle. NEVER THE ROUND: a piece over a live world bobbing with a drop
     shadow was a composited layer re-rastered over the canvas every frame,
     on every game, for a picture at a fifth of its opacity — it was taken
     out for the frame rate, and a round is read through nothing. A screen the motor writes in a column is a column
     on a picture; the same screen with a gear hanging off its corner and a leaf
     behind its card is a screen somebody dressed. It costs nothing to add,
     because the objects were painted for the game already and the cut is 20 KB.

     THE RULES, AND EVERY ONE OF THEM IS A LIMIT:

       three pieces on a screen, never     past that it is a collage, and what
                                           the player came to read is competing
                                           with wallpaper. `count` is clamped;
       every piece bleeds off an edge      a picture floating clear of a corner
                                           is a sticker — the same reason the
                                           end screen's character is cropped by
                                           the bottom of the frame;
       nothing is drawn per frame          two DOM nodes and one composited bob.
                                           A still object blitted on the canvas
                                           would bill a game's frame budget for
                                           something that never changes;
       no piece ever takes a tap           pointer-events:none, on the layer.

     PSEUDO-RANDOM, NOT RANDOM. The pieces come out of a bag that is reshuffled
     only once it is empty, so a pool of four dresses four screens running
     without repeating itself. Sampling the pool independently would put the
     same gear on a panel and on the pause card behind it, which reads as a bug
     rather than as variety. Each piece then takes its own size, tilt, flip,
     bob and depth — in front of the screen's content or behind it.

     A game opts out with `CONFIG.decor = false`. */
  /* --- Jelly: the button's wobble -------------------------------------------

     The motor's button is jelly (motor.css, BUTTON): a shiver under a
     pointer, a bounce under a finger. Both are played BY SCRIPT, on the
     `scale` property, and not by a class: a press is over long before a
     wobble has played, so :active cannot carry it — and a CSS animation set
     on a button would replace the one it may already be playing (an
     entrance, a hop), which would start again from its first frame the
     moment the wobble let go. A script animation is laid over whatever the
     button is doing and leaves nothing behind.

       Jelly.also(selector, part)   one more kind of control that wobbles:
                                    `part`, if given, is the child that
                                    moves (a face, where the control also
                                    holds a word standing under it)

     The switch does not wobble (its bead answers), nor does anything under
     prefers-reduced-motion. An engine with no `scale` property plays
     nothing.

     THE WOBBLE NEVER PASSES WHAT HOLDS IT. A bounce is 14 % of the control's
     width, which is 4 px a side on an icon and 39 on a bar as wide as its
     card — and a card's scrolling body, a sheet or the frame cuts whatever
     passes its edge. So the keyframes are fitted when they are played: the
     room left around the control, down to the nearest box that clips on each
     axis (its lip and the shade under it counted), scales the whole wobble
     down, its shape kept. A control with room to move plays it in full; one
     standing against an edge moves by what the edge leaves (motor.css,
     `--kb-room`, is the room the shell's own scrollers keep for it). */
  var Jelly = (function () {
    var E = "ease-out";
    var TAP = [
      { scale: "1 1", easing: E }, { scale: "1.14 0.84", offset: 0.22, easing: E },
      { scale: "0.92 1.11", offset: 0.46, easing: E }, { scale: "1.06 0.95", offset: 0.68, easing: E },
      { scale: "0.98 1.02", offset: 0.86, easing: E }, { scale: "1 1" }];
    var OVER = [
      { scale: "1 1", easing: E }, { scale: "1.04 0.96", offset: 0.28, easing: E },
      { scale: "0.98 1.03", offset: 0.52, easing: E }, { scale: "1.01 0.995", offset: 0.76, easing: E },
      { scale: "1 1" }];
    var kinds = [[".btn, .mt-x, .kb-arc", null]];
    var still = false;
    try { still = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { still = false; }

    /* the control under a pointer, and the part of it that moves */
    function find(t) {
      if (!t || !t.closest || t.tagName === "CANVAS") return null;
      for (var i = 0; i < kinds.length; i++) {
        var b = t.closest(kinds[i][0]);
        if (!b) continue;
        if (b.disabled) return null;
        return { ctl: b, part: kinds[i][1] ? b.querySelector(kinds[i][1]) : b };
      }
      return null;
    }
    /* the room around a control, in screen px: across and down */
    function room(n, r) {
      var k = n.offsetHeight ? r.height / n.offsetHeight : 1;
      var lip = r.height * 0.07 + 4 * k;
      var x = 1e6, y = 1e6;
      for (var a = n.parentElement; a; a = a.parentElement) {
        var cs = window.getComputedStyle(a);
        var cx = cs.overflowX !== "visible", cy = cs.overflowY !== "visible";
        if (!cx && !cy) continue;
        var q = a.getBoundingClientRect();
        if (cx) x = Math.min(x, r.left - q.left, q.right - r.right);
        if (cy) y = Math.min(y, r.top - q.top, q.bottom - r.bottom - lip);
      }
      return { x: Math.max(0, x), y: Math.max(0, y) };
    }
    /* the keyframes, scaled down to that room */
    function fit(n, frames) {
      var r = n.getBoundingClientRect();
      if (!r.width || !r.height) return frames;
      var m = room(n, r), px = 0, py = 0, i, p, k;
      for (i = 0; i < frames.length; i++) {
        p = frames[i].scale.split(" ");
        px = Math.max(px, (p[0] - 1) / 2); py = Math.max(py, (p[1] - 1) / 2);
      }
      k = Math.min(1, m.x / (r.width * px), m.y / (r.height * py));
      if (k >= 1) return frames;
      if (k < 0.1) return null;                 /* no room: it stays still */
      return frames.map(function (f) {
        var s = f.scale.split(" ");
        var o = { scale: (1 + (s[0] - 1) * k).toFixed(4) + " " + (1 + (s[1] - 1) * k).toFixed(4) };
        if (f.offset != null) o.offset = f.offset;
        if (f.easing) o.easing = f.easing;
        return o;
      });
    }
    function play(n, frames, ms) {
      if (!n || !n.animate) return;
      /* a theme whose controls are not jelly keeps them still (CONFIG.theme,
         injected by the web build: tools/build/build.mjs, THE THEMES) */
      if (typeof CONFIG !== "undefined" && CONFIG.theme && CONFIG.theme.still) return;
      try {
        frames = fit(n, frames);
        if (frames) n.animate(frames, { duration: ms });
      } catch (e) { /* no `scale` here */ }
    }
    if (!still && document.addEventListener) {
      /* capture: a card's cross stops its own press from reaching the round */
      document.addEventListener("pointerdown", function (e) {
        var f = find(e.target);
        if (f) play(f.part, TAP, 700);
      }, true);
      document.addEventListener("pointerover", function (e) {
        if (e.pointerType !== "mouse") return;
        var f = find(e.target);
        if (!f) return;
        var from = e.relatedTarget;
        if (from && (from === f.ctl || f.ctl.contains(from))) return;
        play(f.part, OVER, 600);
      }, true);
    }
    return { also: function (sel, part) { kinds.push([sel, part || null]); } };
  })();


  var Decor = (function () {
    var art = CONFIG.art || {};
    var OFF = CONFIG.decor === false;

    /* The pool, sorted so two builds of the same game scatter the same set.
       `decor01`, `decorBall01`, `decorBolt17` — a game whose objects come off
       two sheets keeps one role per sheet (cut-objects.mjs, --as). */
    var pool = [];
    for (var k in art) {
      if (art.hasOwnProperty(k) && art[k] && /^decor([A-Z]|\d)/.test(k)) pool.push(k);
    }
    pool.sort();

    /* Where a piece may land, in percent of the box it dresses, and which edge
       it hangs off. The x is negative on purpose: every anchor bleeds out. */
    var SPOTS = {
      tl: { h: "left",  v: "top",    x: -7, y: 3 },
      tr: { h: "right", v: "top",    x: -7, y: 4 },
      bl: { h: "left",  v: "bottom", x: -8, y: 5 },
      br: { h: "right", v: "bottom", x: -8, y: 3 },
      l:  { h: "left",  v: "top",    x: -9, y: 36 },
      r:  { h: "right", v: "top",    x: -9, y: 40 }
    };

    var bag = [];
    function take() {
      if (!bag.length) {
        bag = pool.slice();
        for (var i = bag.length - 1; i > 0; i--) {          // Fisher-Yates
          var j = Rand.int(0, i), t = bag[i]; bag[i] = bag[j]; bag[j] = t;
        }
      }
      return bag.pop();
    }

    /* Two nodes per piece, and the split is what keeps both animations honest:
       the SLOT owns the position and the fade, the IMAGE owns the tilt, the
       flip and the bob. One node would make the bob's keyframes overwrite the
       tilt — the same trap #web-title-wrap exists to avoid in the webshell. */
    function piece(key, spot, size, alpha) {
      var slot = document.createElement("div");
      slot.className = "decor-slot";
      var w = Math.round(size * Rand.range(0.82, 1.24));
      slot.style[spot.h] = (spot.x + Rand.range(-2.5, 2.5)).toFixed(1) + "%";
      slot.style[spot.v] = (spot.y + Rand.range(-3, 3)).toFixed(1) + "%";
      slot.style.width = w + "px";
      slot.style.setProperty("--d-a", alpha.toFixed(2));

      var img = document.createElement("img");
      img.className = "decor-piece";
      img.alt = "";
      img.src = art[key];
      img.style.setProperty("--d-r", Rand.range(-19, 19).toFixed(1) + "deg");
      img.style.setProperty("--d-f", Rand.chance(0.5) ? "1" : "-1");
      img.style.setProperty("--d-bob", Math.round(w * 0.055) + "px");
      img.style.animationDuration = Rand.range(5.5, 9).toFixed(1) + "s";
      img.style.animationDelay = "-" + Rand.range(0, 6).toFixed(1) + "s";
      slot.appendChild(img);
      return slot;
    }

    function layer(box, cls) {
      var lay = document.createElement("div");
      lay.className = "decor-layer " + cls;
      box.appendChild(lay);
      return lay;
    }

    /* Direct children only: a box may hold a screen with its own dressing
       (#frame holds the end screen), and clearing one must not take the
       other's with it. */
    function clear(box) {
      if (!box) return;
      for (var i = box.children.length - 1; i >= 0; i--) {
        var c = box.children[i];
        if (c.className && String(c.className).indexOf("decor-layer") === 0) box.removeChild(c);
      }
    }

    /* opts: { count, spots, size, opacity, front, cls }
         count    1..3, clamped — and never more than there are spots left
         spots    which anchors this screen allows (see SPOTS)
         size     the base width in design px; each piece varies around it
         opacity  what a piece BEHIND the content is worth; one in front of it
                  gets two thirds of that, because it lands over text
         front    the odds a piece is in front of the content at all
         cls      an extra class on the layer, for a caller that needs its own
                  depth (the level map) */
    function dress(box, opts) {
      if (OFF || !pool.length || !box) return;
      opts = opts || {};
      clear(box);
      var spots = (opts.spots || ["tl", "br"]).slice();
      var n = clamp(opts.count || 1, 1, Math.min(3, spots.length));
      var size = opts.size || 170;
      var alpha = opts.opacity == null ? 0.55 : opts.opacity;
      var odds = opts.front == null ? 0.34 : opts.front;
      var extra = opts.cls ? " " + opts.cls : "";
      var lays = {}, slots = [];

      for (var i = 0; i < n; i++) {
        var spot = SPOTS[spots.splice(Rand.int(0, spots.length - 1), 1)[0]];
        if (!spot) continue;
        var depth = Rand.chance(odds) ? "front" : "back";
        var lay = lays[depth] || (lays[depth] = layer(box, depth + extra));
        var slot = piece(take(), spot, size, depth === "front" ? alpha * 0.62 : alpha);
        lay.appendChild(slot);
        slots.push(slot);
      }
      /* The fade is what keeps a panel from flashing its dressing in before
         its own card: one frame at opacity 0, then the transition. */
      requestAnimationFrame(function () {
        for (var i = 0; i < slots.length; i++) slots[i].classList.add("on");
      });
    }

    function end() {
      /* Never bottom-right: that corner is the character's, and the two of them
         stacked is the crowded end screen the artwork was drawn to replace. */
      dress($("screen-end"), {
        count: 2, spots: ["tl", "tr", "l", "bl"],
        size: 195, opacity: 0.5, front: 0.35
      });
    }

    /* The module wires itself to the state machine rather than being called
       from the bootstrap: a layer the motor only decorates with has no business
       adding a line to the round's start-up path. */
    if (!OFF && pool.length) {
      onState(function (s) {
        if (s === "end") end();
        /* The end screen is only faded out (.screen.hidden), so its pieces
           stayed in the document behind every later round, still bobbing
           under a drop-shadow — the one thing a replay had that the first
           round did not. They go once the fade (.25 s) is over. */
        else if (s === "playing") setTimeout(function () {
          if (State === "playing") clear($("screen-end"));
        }, 400);
      });
    }

    return {
      has: function () { return !pool.length ? false : !OFF; },
      dress: dress, clear: clear
    };
  })();

  /* --- Brand: the studio signature on the title screen ---------------------

     `CONFIG.brand` is injected by tools/build/build.mjs — the mark out of
     `assets/image/brand/newrare.webp`, the version out of the game's manifest — so a
     game declares nothing and the thirteen sign themselves identically. The
     block is built here rather than written into page.html for the same reason
     the painted layer is: it is one piece of markup that would otherwise live
     in thirteen copies plus the template, configured by none of them.

     It goes on the intro and nowhere else. The web target keeps it as it is:
     its menu APPENDS to #screen-intro instead of rebuilding it, and the
     signature takes the bottom-left corner the menu leaves empty. */
  function buildBrand() {
    var brand = CONFIG.brand;
    if (!brand || !brand.mark) return;
    var screen = $("screen-intro");
    if (!screen || $("brand-sig")) return;

    var sig = document.createElement("div");
    sig.id = "brand-sig";

    var img = document.createElement("img");
    img.className = "brand-mark";
    img.src = brand.mark;
    img.alt = "";
    sig.appendChild(img);

    var copy = document.createElement("div");
    copy.className = "brand-copy";

    var line = document.createElement("div");
    line.className = "brand-line";
    line.textContent = brand.label || "Newrare";
    copy.appendChild(line);

    /* No number in the manifest is not an error: a game that has never been
       versioned signs itself with the mark and the name, and the empty node
       collapses on its own (.brand-ver:empty). */
    var ver = document.createElement("div");
    ver.className = "brand-ver";
    ver.textContent = brand.version ? "v" + brand.version : "";
    copy.appendChild(ver);

    sig.appendChild(copy);
    screen.appendChild(sig);
  }

  /* --- Demo: the how-to-play stage, acted for the hand the player holds ----

     The stage (#intro-demo, page.html) acts a GESTURE with the shared finger,
     which is the truth on a phone and a lie on a desk (Desk, packages/engine):
     there, the round is played with a mouse or with keys. So the stage is
     acted for the device, and the device is followed live:

       touch   the finger, as it always was, and no legend at all
       desk    a MOUSE CURSOR on the finger's very choreography, a WAVE where
               it clicks — or, for a game played with the keyboard alone, the
               KEYS pressed where the finger was — and a LEGEND under the stage
               naming every control the round takes

     WHAT THE DESK PLAYS WITH is `CONFIG.intro.desk`, the game's own word, one
     row per control:

       desk: [{ keys: ["space"], mouse: ["click"] }]          SPACE or [click]
       desk: [{ mouse: ["aim", "click"] }]                    [aim] [click]
       desk: [{ keys: ["left", "right"], does: "Turn" },
              { keys: ["up"], does: "Jump" }]

     `keys` are named keys (`left right up down space`) or printed as written
     ("Q–Y"); `mouse` are actions — `aim click hold drag grab` (grab: click,
     hold and release) — drawn as a button with its pictogram; a row with both
     reads "keys OR mouse". `does` is English, translated like every word a
     game writes. The FIRST row decides the stage: any mouse in it and the
     cursor acts, keys alone and the keys do. A game that declares nothing
     gets what its gesture is played with (`DEFAULTS`).

     The cursor is `.demo-cursor`, a child of `.demo-hand` — it rides the
     SKIN's choreography and is painted over anything the hand carries in its
     own ::before — and the wave `.demo-click` sits on its tip. The wave is
     timed by two tokens a SKIN sets beside its own hand: `--click-dur` (the
     hand's cycle) and `--click-at` (when in that cycle the click lands); a
     choreography that clicks twice gives `.demo-click` keyframes of its own.
     The keys are `.demo-key`, classed `key-<name>`, on the motor's `keyTap`
     / `keyHold` or on keyframes of the SKIN's. */
  var Demo = (function () {
    var NAMED = { space: "Space", left: "←", right: "→", up: "↑", down: "↓" };
    var ACT = { aim: "Aim", click: "Click", hold: "Hold", drag: "Drag", grab: "Click, hold and release" };
    function svg(body) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
    }
    // a mouse with its left button pressed: the press, held or not
    var MOUSE_DOWN = '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7"/>' +
      '<path d="M7.4 9.6V8.6A4.6 4.6 0 0 1 12 4v6H7.4z" fill="currentColor"/>';
    var ICON = {
      aim:   svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>' +
               '<path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>'),
      click: svg('<path d="M14 4.1 12 6M5.1 8l-2.9-.8M6 12l-1.9 2M7.2 2.2 8 5.1"/>' +
               '<path d="M9.04 9.69a.5.5 0 0 1 .65-.65l11 4.5a.5.5 0 0 1-.07.95l-4.35 1.04a1 1 0 0 0-.74.74l-1.04 4.35a.5.5 0 0 1-.95.07z"/>'),
      hold:  svg(MOUSE_DOWN + '<circle cx="12" cy="15.5" r="1.4" fill="currentColor"/>'),
      drag:  svg('<path d="M2 12h20M5 9l-3 3 3 3M19 9l3 3-3 3"/><path d="M12 6v12"/>'),
      grab:  svg(MOUSE_DOWN + '<path d="M9.5 15.5h5M12.5 13.5l2 2-2 2"/>')
    };
    /* What a gesture is played with when the game says nothing: the keys the
       bootstrap binds for it (section 7) and the mouse that always works. */
    var DEFAULTS = {
      tap:   [{ keys: ["space"], mouse: ["click"] }],
      hold:  [{ keys: ["space"], mouse: ["hold"] }],
      swipe: [{ keys: ["left", "right"] }],
      drag:  [{ mouse: ["grab"] }],
      aim:   [{ mouse: ["aim", "click"] }]
    };

    function kind() { return CONFIG.intro.demo || "tap"; }

    function rows() {
      var d = CONFIG.intro.desk, k = kind(), list, i, r, out = [];
      if (d && d.length) return d;
      list = DEFAULTS[k] || DEFAULTS.tap;
      for (i = 0; i < list.length; i++) {
        r = { mouse: list[i].mouse };
        // a key the bootstrap does not bind is a key that does nothing
        if (CONFIG.keyboard !== false) {
          r.keys = list[i].keys;
          if (k === "swipe" && CONFIG.swipeUp) r.keys = r.keys.concat(["up"]);
          if (k === "swipe" && CONFIG.swipeDown) r.keys = r.keys.concat(["down"]);
        }
        out.push(r);
      }
      return out;
    }

    function apply() {
      var root = document.documentElement;
      if (Desk.on()) root.classList.add("is-desk"); else root.classList.remove("is-desk");
    }

    function node(tag, cls) { var n = document.createElement(tag); n.className = cls; return n; }
    function cap(name, cls) {
      var c = node("span", cls + " key-" + (NAMED[name] ? name : "x") + (name === "space" ? " key-wide" : ""));
      c.setAttribute("data-key", name);
      return c;
    }
    function chip(act) {
      var c = node("span", "btn btn-sm btn-plate demo-chip act-" + act);
      c.innerHTML = ICON[act] || ICON.click;
      var w = node("span", "chip-word");
      w.setAttribute("data-word", ACT[act] || act);
      c.appendChild(w);
      return c;
    }
    function word(text, cls) {
      var w = node("span", cls);
      w.setAttribute("data-word", text);
      return w;
    }

    function build() {
      var demo = $("intro-demo"), stage = demo && demo.querySelector(".demo-stage");
      if (!stage || demo.querySelector(".demo-legend")) return;
      var list = rows(), first = list[0] || {}, mouse = !!(first.mouse && first.mouse.length), i, j, r;
      demo.classList.add(mouse ? "desk-mouse" : "desk-keys");

      if (mouse) {
        // the cursor and its wave, inside the hand so they ride its choreography
        var hand = stage.querySelector(".demo-hand");
        if (hand) {
          var cur = node("i", "demo-cursor");
          cur.appendChild(node("i", "demo-click"));
          hand.appendChild(cur);
        }
      } else {
        var keys = node("div", "demo-keys");
        for (i = 0; i < (first.keys || []).length; i++) keys.appendChild(cap(first.keys[i], "demo-key k" + i));
        stage.appendChild(keys);
      }

      // The legend sits between the stage and the caption, inside #intro-demo,
      // so it travels with the stage into the web shell's Help card.
      var legend = node("div", "demo-legend");
      for (r = 0; r < list.length; r++) {
        var row = node("div", "demo-legend-row"), ks = list[r].keys || [], ms = list[r].mouse || [];
        for (j = 0; j < ks.length; j++) row.appendChild(cap(ks[j], "legend-key"));
        if (ks.length && ms.length) row.appendChild(word("or", "legend-or"));
        for (j = 0; j < ms.length; j++) row.appendChild(chip(ms[j]));
        if (list[r].does) row.appendChild(word(list[r].does, "legend-does"));
        legend.appendChild(row);
      }
      var caption = $("demo-caption");
      demo.insertBefore(legend, caption && caption.parentNode === demo ? caption : null);

      Desk.watch(apply);
      apply();
    }

    /* Every word on the stage and in the legend, in the player's language.
       Called from applyCopy, which is what a language change comes back
       through. A named key is a word ("Space" → ESPACE) or a glyph; any
       other key is printed as the game wrote it. */
    function relabel() {
      var demo = $("intro-demo");
      if (!demo) return;
      var caps = demo.querySelectorAll("[data-key]"), words = demo.querySelectorAll("[data-word]"), i, name;
      for (i = 0; i < caps.length; i++) {
        name = caps[i].getAttribute("data-key");
        caps[i].textContent = upper(NAMED[name] ? Lang.t(NAMED[name]) : name);
      }
      for (i = 0; i < words.length; i++) words[i].textContent = upper(Lang.t(words[i].getAttribute("data-word")));
    }

    function label(name) { return upper(NAMED[name] ? Lang.t(NAMED[name]) : name); }

    return { build: build, relabel: relabel, rows: rows, label: label };
  })();

  // --- Intro: logo, copy and the animated how-to-play demo ----------------
  function buildIntro() {
    /* The painted screens come first: the title image below replaces the icon,
       so the icon must not be shown and then hidden. */
    Art.dress("screen-intro");
    Art.dress("screen-end");
    Art.dressFrame();
    Art.buildCharacter();
    var hasArtTitle = Art.titleImage();
    buildBrand();

    /* A game with a logotype hides the app icon: the picture already carries
       the name and the mark, and the two stacked is the crowded intro the
       artwork was drawn to replace. */
    var logo = !hasArtTitle && CONFIG.intro.logo && ASSETS.images[CONFIG.intro.logo];
    var img = $("app-icon");
    if (logo) { img.src = logo; img.alt = CONFIG.title; } else { img.style.display = "none"; }
    if (!hasArtTitle) $("intro-title").textContent = upper(CONFIG.title);
    $("intro-tagline").innerHTML = Desk.words(CONFIG.tagline);
    $("intro-demo").className = "demo-" + (CONFIG.intro.demo || "tap");
    $("demo-caption").textContent = CONFIG.intro.caption || "";
    Demo.build();
    applyCopy();
  }

  /* The six fixed strings, written into the page. They are the one piece of a
     game's copy that is NOT written at the moment it is read — the nodes are
     filled once at boot and then sit there — so a language change has to come
     back through here. The web shell calls it; a playable calls it once from
     buildIntro and never again. */
  function applyCopy() {
    $("btn-start").textContent = upper(Lang.t(CONFIG.copy.start));
    $("btn-cta").textContent = upper(Lang.t(CONFIG.copy.ctaBar));
    $("btn-install").textContent = upper(Lang.t(CONFIG.copy.ctaEnd));
    $("btn-replay").textContent = Lang.t(CONFIG.copy.replay);
    $("hud-score-lbl").textContent = upper(Lang.t(CONFIG.copy.scoreLabel));
    $("eo-scorelbl").textContent = upper(Lang.t(CONFIG.copy.endScore));
    Demo.relabel();
  }

  // --- End screen: the reveal, as a list of beats ---------------------------
  /* THE SEQUENCE IS A LIST OF BEATS, chosen in lab/end-screen.html (preset
     `G · Chosen`, which replays this list). Each beat starts AFTER the end of
     the active beat above it, or WITH its start, plus a delay; a beat that has
     nothing to do on this round (no stat rows, no stars, no character art, a
     layer with nothing to pay) is skipped, and the next one anchors on the one
     before it. So the screen is one schedule rather than a dozen hand-placed
     timers, and a fifth stat row moves everything under it by one step.

       char      the character rises, alone on the screen       1000 ms
       title     stamped in                                      600 ms
       score     pops 100 ms into the title and counts up        910 ms
       gain      the coins line, three parts                     (meta)
       stars     three pops — an empty star pops too, so the row
                 lasts the same whatever the round scored
       rows      one stat row per step
       coins     the cascade into the wallet                     (meta)
       offer     the ad button                                   (meta)
       ceremony  the gift boxes                                  (meta)
       buttons   the way out, one every 100 ms

     The coins line, the stars and the rows start together and step on ONE
     500 ms grid, so what lands on a beat lands on all three at once.

     FOUR OF THE BEATS ARE NOT THE MOTOR'S. The web target's meta layer owns
     the coins line, the cascade, the offer and the gift boxes and registers
     them with `onEndBeat(id, { applies, count, play })`; a playable has none
     of them, so its way out lands with the rows — exactly what the lab shows
     with the coins turned off. The way out still waits for every `onReveal`
     hook below, which is how a gift being picked holds it. */
  var EndScreen = (function () {
    var timers = [];
    var BEATS = [
      { id: "char",     mode: "after", delay: 0,   dur: 1000 },
      { id: "title",    mode: "after", delay: 0,   dur: 600 },
      { id: "score",    mode: "with",  delay: 100, dur: 910 },
      { id: "gain",     mode: "after", delay: 0,   dur: 500, gap: 500 },
      { id: "stars",    mode: "with",  delay: 0,   dur: 500, gap: 500 },
      { id: "rows",     mode: "with",  delay: 0,   dur: 500, gap: 500 },
      { id: "coins",    mode: "after", delay: 0,   dur: 1000 },
      { id: "offer",    mode: "with",  delay: 0,   dur: 500 },
      { id: "ceremony", mode: "with",  delay: 0,   dur: 500 },
      { id: "buttons",  mode: "with",  delay: 0,   dur: 100, gap: 100 }
    ];
    // The reveal climbs: each star rings the kit's `star` a step higher.
    var STAR_RATE = [1, 1.19, 1.42];
    var layers = {};
    function beat(id, spec) { layers[id] = spec; }

    /* A counter the motor writes until a layer writes the figure itself: the
       meta layer splits the score at the coin rate into two spans, and a count
       still running would wipe them on its next frame. The landing still
       happens — the layer wrote the final figure. */
    function countUp(el, target, dur, cb) {
      var start = performance.now();
      function step(now) {
        if (el.childElementCount) { if (cb) cb(); return; }
        var p = clamp((now - start) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(e * target);
        if (p < 1) requestAnimationFrame(step);
        else { el.textContent = target; if (cb) cb(); }
      }
      requestAnimationFrame(step);
    }

    /* THE PUNCH — the score landing. The whole screen gives a small kick and
       a white flash goes over it: one hit, where the confetti used to be two
       bursts. */
    function punch() {
      var sc = $("screen-end");
      if (!sc) return;
      if (sc.animate) sc.animate([{ transform: "scale(1.05)" }, { transform: "none" }],
        { duration: 380, easing: "cubic-bezier(.2,1.4,.4,1)" });
      var f = document.createElement("div");
      f.className = "eo-fx eo-flash";
      sc.appendChild(f);
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 360);
    }

    /* Where each active beat starts and ends, in ms from the screen's first
       frame. */
    function plan(result, own) {
      var out = [], prev = null;
      BEATS.forEach(function (b) {
        var s = own[b.id] || layers[b.id];
        if (!s || (s.applies && !s.applies(result))) return;
        var n = s.count ? s.count(result) : 1;
        var start = prev ? (b.mode === "with" ? prev.start : prev.end) + b.delay : b.delay;
        if (start < 0) start = 0;
        var e = { b: b, s: s, n: n, start: start,
                  end: start + (b.gap || 0) * Math.max(0, n - 1) + b.dur };
        out.push(e);
        prev = e;
      });
      return out;
    }

    // result: { title, variant:""|"win"|"perfect", score, stars:0..3|null,
    //           rows:[{label, value, grade}] }
    function show(result) {
      timers.forEach(clearTimeout); timers = [];
      Confetti.clear();
      function T(fn, ms) { timers.push(setTimeout(fn, Math.round(ms))); }

      var title = $("eo-title");
      title.textContent = upper(Lang.t(result.title || CONFIG.copy.gameOver));
      Fit.one("eo-title");
      Fit.one("eo-score", String(result.score || 0));
      title.className = "eo-title" + (result.variant ? " " + result.variant : "");
      ["eo-title", "eo-scorelbl", "eo-score"].forEach(function (id) { $(id).classList.remove("show", "pop"); });
      $("eo-score").textContent = "0";
      $("btn-install").classList.remove("show");
      $("btn-replay").classList.remove("show");

      // Stars (pass null / undefined to hide the row entirely).
      var stars = result.stars;
      var hasStars = stars != null;
      $("eo-stars").classList.toggle("hidden", !hasStars);
      for (var i = 1; i <= 3; i++) $("star-" + i).className = "star";

      // Stat rows are rebuilt every round so a replay starts clean.
      var rows = result.rows || [];
      var box = $("eo-stats"), html = "";
      rows.forEach(function (r, i) {
        var label = r.grade === "gold"
          ? '<span class="spark">✦</span> ' + upper(Lang.t(r.label)) + ' <span class="spark">✦</span>'
          : upper(Lang.t(r.label));
        html += '<div class="eo-row' + (r.grade ? " " + r.grade : "") + '" id="eo-row-' + i + '">' +
                '<span class="eo-lab">' + label + '</span><span class="eo-val" id="eo-val-' + i + '">0</span></div>';
      });
      box.innerHTML = html;

      Art.hideCharacter();
      var mine = ++shown;

      var own = {
        char: {
          applies: function () { return Art.has("characterNeutral") || Art.has("characterSad") || Art.has("characterHappy"); },
          play: function () { Art.showCharacter(stars); }
        },
        title: { play: function () { title.classList.add("show"); } },
        score: {
          play: function (r, b) {
            var sc = $("eo-score");
            $("eo-scorelbl").classList.add("show");
            sc.classList.add("show");
            countUp(sc, result.score || 0, b.dur, function () {
              sc.classList.add("pop");
              Sound.ui("score", 0.8);
              punch();
            });
          }
        },
        stars: {
          applies: function () { return hasStars; },
          count: function () { return 3; },
          play: function (r, b) {
            for (var s = 0; s < 3; s++) {
              (function (idx) {
                T(function () {
                  var el = $("star-" + (idx + 1)), lit = idx < stars;
                  el.className = "star " + (lit ? "on" : "dim");
                  if (!lit) { Sound.ui("tick", 0.3, 0.8); return; }
                  Sound.ui("star", 0.75, STAR_RATE[idx] || 1.42);
                  Confetti.glitter(el);
                  if (idx === 2) Confetti.glitter($("eo-stars"));
                }, idx * b.gap);
              })(s);
            }
          }
        },
        rows: {
          applies: function () { return rows.length > 0; },
          count: function () { return rows.length; },
          play: function (r, b) {
            rows.forEach(function (row, i) {
              T(function () {
                $("eo-row-" + i).classList.add("show");
                var el = $("eo-val-" + i);
                if (typeof row.value === "number") countUp(el, row.value, Math.max(120, b.dur * 1.2));
                else el.textContent = upper(Lang.t(row.value));
                Sound.ui("tick", 0.5, 1 + i * 0.07);
              }, i * b.gap);
            });
          }
        },
        /* The way out — once every layer that asked for the last beat of the
           reveal has had it (onReveal below). */
        buttons: {
          count: function () { return 2; },
          play: function (r, b) {
            runReveal(result, 0, function () {
              if (mine !== shown || State !== "end") return;   // a newer screen, or none
              $("btn-install").classList.add("show");
              T(function () { $("btn-replay").classList.add("show"); }, b.gap);
            });
          }
        }
      };

      // A lost round rains on its own screen, from its first frame.
      if (hasStars && stars === 0) Confetti.rain();
      plan(result, own).forEach(function (e) {
        T(function () { e.s.play(result, e.b, e.n); }, e.start);
      });
    }

    /* THE WAY OUT WAITS FOR WHATEVER THE SCREEN STILL HAS TO HAND OVER. A
       layer above the motor may own one more beat of this screen — the web
       target's meta layer turns the three stars into three gift boxes on a
       level's first perfect round, and hands over the stickers the map now
       owes — and a row of buttons arriving under a choice is a way past it.
       So the beat where the CTA would land runs these hooks first, in order
       of registration, each handed the next as its `done`, and the buttons
       come with the last one. The motor registers none: a playable lands its
       CTA on the beat it always did. `shown` is the guard a delayed `done`
       needs — a hook that answers after the player has left (or after a
       second round's screen) must not light that screen's buttons. */
    var revealHooks = [], shown = 0;
    function onReveal(fn) { revealHooks.push(fn); }
    function runReveal(result, i, fin) {
      if (i >= revealHooks.length || State !== "end") { fin(); return; }
      var called = false;
      revealHooks[i](result, function () { if (!called) { called = true; runReveal(result, i + 1, fin); } });
    }

    /* THE REVEAL IS A CASCADE OF TIMERS, AND IT HAS TO BE CANCELLABLE. A
       player who taps PLAY AGAIN before the last stat row has landed leaves
       a dozen setTimeouts in flight, and until this existed they went on
       firing INSIDE the next round: confetti bursts, the star and row chimes,
       the character settling, and — the one with teeth — `.show` put back on
       the two buttons a moment after setState had taken it off. `show()`
       cleared them, but only on the way into the NEXT end screen, which is
       one round too late. The shell calls this whenever the state leaves
       "end". */
    function clear() { timers.forEach(clearTimeout); timers = []; shown++; }

    return { show: show, clear: clear, onReveal: onReveal, beat: beat };
  })();

  /* --- Perf: a readout on the device itself ------------------------------
     Add `?perf=1` to a game's URL and this box appears; without it not a line
     of it runs. It exists because the two machines disagree: a desktop absorbs
     costs a phone cannot, and no bench on a laptop reproduces the phone that
     is actually stuttering.

     What it shows, and why that split is the whole point:

       fps / worst     the real frame interval, which includes everything —
                       script, style, layout, paint, raster, composite.
       main            how much of the worst frame the MAIN THREAD owned, read
                       from the browser's own long-animation-frame report
                       (Chromium; Firefox has no equivalent and shows "n/a").
       verdict         `main` says which half to look at. A long frame with a
                       long `main` is JavaScript, style or layout — profile the
                       game code. A long frame with a SHORT `main` is paint,
                       raster or compositing: the main thread was idle and the
                       frame still missed, which is what an animated paint
                       property or an oversized layer does, and it is the one
                       failure a JS profiler cannot see.

     Read it while playing, not on the menu: the callouts and the HUD only cost
     anything once a round is running.                                       */
  var Perf = (function () {
    var on = false;
    /* `perf=1` is the live readout, `perf=bench` the self-measuring sweep
       further down. Anything else, and not a line of this module runs. */
    try { on = /[?&#]perf=(1|bench)\b/.test(location.search + location.hash); } catch (e) {}
    if (!on) return { frame: function () {} };

    /* `?perf=1&off=vig,decor` switches a suspect off ON THE DEVICE. The probe
       above says whether a stutter is main-thread or paint/raster; it cannot
       say WHICH layer, and no bench on a laptop reproduces a phone's raster.
       So the bisect moves here: turn one thing off, play the same beat, watch
       `worst`. What is available, from the cheapest guess to the broadest:

         vig     Overlay.vignette — the glow (ScreenFx.glow), outright
         sfx     ScreenFx, the full-screen effects layer, outright (read by
                 ScreenFx itself, which is defined after this module)
         fx      the canvas juice: bursts, rings, the full-frame flash, shake
         pops    every callout, outright
       and, once `pops` has been shown to be the one, inside a callout:
         decor   the layers behind the word (band, dots, rays, ring, chevrons)
         word    the word's glyph layers, all of them
         glow    just the two BLURRED text-shadows
         shadow  the whole text-shadow stack, blurred and solid
         stroke  just the 14px path stroke around the glyphs
         face    just the gradient face (a second glyph pass, clipped)
         sub     the sub-line under the word

       Canvas drawing is rasterized off the main thread too, so `fx` and `pops`
       together separate the two halves of a pickup: if `off=fx` flattens the
       spike it is the canvas, if `off=pops` does it is the DOM. The box lists
       what is currently off, so a reading is never misattributed. */
    var off = {};
    try {
      var m = /[?&]off=([a-z,]+)/.exec(location.search + location.hash);
      if (m) {
        var names = m[1].split(",");
        for (var k = 0; k < names.length; k++) off[names[k]] = true;
      }
    } catch (e) {}

    function noop() {}
    if (off.vig)  Overlay.vignette = noop;
    // `pops` takes out both halves of Pop: the DOM callout and the number it
    // draws on the canvas. They are one system, so they are one switch.
    if (off.pops) { Pop.show = function () { return null; }; Pop.text = noop; }
    if (off.fx) {
      Fx.burst = noop; Fx.ring = noop; Fx.flash = noop; Fx.shake = noop;
    }
    /* Inside a callout, the word is rendered several times over: a 14px path
       stroke, three solid extrusion copies, two blurred ones, and a second
       glyph pass used as the mask for the gradient face. Each of these takes
       one of them out, so a reading names the layer instead of the module. */
    var OFF_CSS = {
      decor:  ".pop-d,.pop-d-dash,.pop-d-spark{display:none!important}",
      shadow: ".pop-ltr{text-shadow:none!important}",
      glow:   ".pop-ltr{text-shadow:0 5px 0 var(--ink),0 10px 0 var(--ink)," +
              "0 15px 0 var(--ink2)!important}",              // the two blurs only
      stroke: ".pop-ltr{-webkit-text-stroke-width:0!important}",
      face:   ".pop-ltr::before{display:none!important}",
      sub:    ".pop-sub{display:none!important}",
      word:   ".pop-ltr{text-shadow:none!important;-webkit-text-stroke-width:0!important}" +
              ".pop-ltr::before{display:none!important}"
    };
    var rules = "", key;   /* OFF_CSS is also what the ?perf=bench sweep applies */
    for (key in OFF_CSS) if (off[key]) rules += OFF_CSS[key];
    if (rules) {
      var css = document.createElement("style");
      css.textContent = rules;
      document.head.appendChild(css);
    }
    var offList = Object.keys(off).join(",");

    /* `?perf=bench` — the device measures itself.
       A laptop cannot stand in for a phone here, and it was tried: a software
       rasterizer says a callout's halftone decor is 92% of its cost and the
       blurred shadows nothing, while this phone said the opposite, because a
       GPU fills area almost for free and pays for blur passes instead. And the
       GPU's own work cannot be read back — it is asynchronous and Chrome
       exposes no per-layer timing (see tools/lab/bench-raster.mjs, which says
       the same at more length).
       So the sweep runs here. It fires the same callout over and over, once
       per variant, back to back in one session on one device, and prints a
       table: same hardware, same thermal state, same everything but the layer
       under test. Read the ORDER of the rows, not the milliseconds.
       Start a round, put the phone down, wait — it takes about a minute. */
    var bench = false;
    try { bench = /[?&]perf=bench\b/.test(location.search + location.hash); } catch (e) {}

    var box = null, prev = 0, frames = 0, worst = 0, over = 0, since = 0;
    var mainWorst = 0, mainKnown = false;
    /* Ask whether the browser CAN report a long main-thread frame, rather than
       waiting for one to arrive. It is the case that matters: a long frame with
       no report is the verdict, so "no report yet" and "cannot report" must not
       look the same. */
    try {
      mainKnown = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
        PerformanceObserver.supportedEntryTypes.indexOf("long-animation-frame") >= 0);
    } catch (e) {}

    /* The browser reports a long animation frame with the main thread's share
       of it already broken down. Only the total is used here: the interesting
       question on a phone is not which main-thread phase was slow, it is
       whether the main thread was involved at all. */
    try {
      new PerformanceObserver(function (list) {
        var e = list.getEntries();
        for (var i = 0; i < e.length; i++) if (e[i].duration > mainWorst) mainWorst = e[i].duration;
      }).observe({ type: "long-animation-frame", buffered: false });
    } catch (e) {}

    function ensure() {
      if (box) return box;
      box = document.createElement("div");
      /* Inline styles, outside the frame: a probe must not need a rule in the
         motor stylesheet, and it must not ride the frame's scale transform. */
      box.style.cssText = "position:fixed;left:6px;top:6px;z-index:9999;" +
        "padding:6px 8px;border-radius:6px;background:rgba(0,0,0,.72);color:#eafcff;" +
        "font:700 11px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre;" +
        "pointer-events:none;text-align:left";
      document.body.appendChild(box);
      return box;
    }

    function frame() {
      var t = (window.performance && performance.now) ? performance.now() : Date.now();
      if (prev) {
        var dt = t - prev;
        frames++; since += dt;
        if (dt > worst) worst = dt;
        if (dt > 32) over++;
        /* In sweep mode the box belongs to the sweep's table: the live
           readout would overwrite it once a second. */
        if (since >= 1000 && bench) { frames = 0; since = 0; worst = 0; over = 0; mainWorst = 0; }
        else if (since >= 1000) {
          var fps = Math.round(frames * 1000 / since);
          var main = mainKnown ? Math.round(mainWorst) + "ms" : "n/a";
          var verdict = worst < 32 ? "ok"
            : !mainKnown ? "slow — no main-thread report here"
            : mainWorst > worst * 0.6 ? "main thread" : "paint/raster";
          ensure().textContent =
            "fps " + fps + "   worst " + Math.round(worst) + "ms\n" +
            "main " + main + "   >32ms " + over + "/s" +
            (verdict ? "\n" + verdict : "") +
            /* What a game on the beat is judged on: how late this device
               plays a sound (Beat takes it out of its clock), how long the
               last press waited for its handler, and the canvas in pixels —
               plus whatever a game adds (window.__perfNote). */
            "\naudio " + Math.round(Beat.latency() * 1000) + "ms   tap " + Math.round(Input.lag()) + "ms" +
            "\ncanvas " + canvas.width + "x" + canvas.height +
            (window.__perfNote ? "   " + window.__perfNote : "") +
            (offList ? "\noff: " + offList : "");
          frames = 0; since = 0; worst = 0; over = 0; mainWorst = 0;
        }
      }
      prev = t;
    }

    /* --- the device sweep ------------------------------------------------
       Each pass: apply one variant's CSS, fire N callouts on a fixed cadence,
       and keep the frame intervals. Nothing here touches the game's own state
       beyond showing callouts, so the round keeps playing under it. */
    var PASSES = ["base", "glow", "shadow", "face", "decor", "word", "sub"];
    var SWEEP_STYLE = "bonus";        // the callout a pickup fires
    var SWEEP_N = 16, SWEEP_GAP = 260;

    function benchRun() {
      var css = document.createElement("style");
      document.head.appendChild(css);
      var results = [], pass = 0;

      function report(done) {
        var lines = ["callout: " + SWEEP_STYLE + "  x" + SWEEP_N, ""], i, r;
        lines.push("variant   p95  worst  slow/s");
        for (i = 0; i < results.length; i++) {
          r = results[i];
          lines.push(pad(r.name, 9) + pad(Math.round(r.p95), 5) + pad(Math.round(r.worst), 7) +
            (Math.round(r.rate * 10) / 10));
        }
        if (!done) lines.push("…" + PASSES[pass]);
        ensure().textContent = lines.join("\n");
      }
      function pad(v, n) { v = String(v); while (v.length < n) v += " "; return v; }

      function next() {
        if (pass >= PASSES.length) { report(true); return; }
        var name = PASSES[pass];
        css.textContent = name === "base" ? "" : (OFF_CSS[name] || "");
        report(false);
        var stamps = [], fired = 0;
        var running = true;
        function tick(t) { if (!running) return; stamps.push(t); requestAnimationFrame(tick); }
        requestAnimationFrame(tick);
        var iv = setInterval(function () {
          if (fired++ >= SWEEP_N) {
            clearInterval(iv);
            setTimeout(function () {
              running = false;
              var d = [], i;
              for (i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
              d.sort(function (a, b) { return a - b; });
              var over = 0;
              for (i = 0; i < d.length; i++) if (d[i] > 32) over++;
              /* Frames over 32 ms per SECOND, not per pass: a pass that ran a
                 little longer would otherwise look worse than one that did
                 not. p95 and worst are already durations. */
              var secs = 0, j;
              for (j = 0; j < d.length; j++) secs += d[j];
              secs = secs / 1000 || 1;
              results.push({
                name: name,
                p95: d.length ? d[Math.min(d.length - 1, Math.floor(d.length * 0.95))] : 0,
                worst: d.length ? d[d.length - 1] : 0,
                rate: over / secs
              });
              pass++;
              Pop.clear();
              next();
            }, 500);
            return;
          }
          Pop.show(SWEEP_STYLE, { word: "COMBO X5", sub: "+120", silent: true });
        }, SWEEP_GAP);
      }
      next();
    }

    /* The sweep needs a round underway: a callout over the menu measures the
       menu. It starts itself on the first frame the game actually renders. */
    var benchStarted = false;
    function maybeBench() {
      if (!bench || benchStarted) return;
      benchStarted = true;
      ensure().textContent = "bench: starting…";
      setTimeout(benchRun, 1200);
    }

    return { frame: function () { maybeBench(); frame(); } };
  })();

  // --- Round clock -------------------------------------------------------
  var Round = (function () {
    var left = 0, running = false, fired = false;
    function reset() {
      left = CONFIG.gameSeconds; running = true; fired = false;
      if (CONFIG.gameSeconds > 0) HUD.setTime(left);
    }
    function tick(dt) {
      if (!running || CONFIG.gameSeconds <= 0) return;
      left = Math.max(0, left - dt);
      HUD.setTime(left);
      if (left <= 0 && !fired) {
        fired = true;
        // The game decides what "time up" means (end now, sudden death…).
        if (Game.onTimeUp) Game.onTimeUp();
        else endRound({ title: CONFIG.copy.timeUp });
      }
    }
    return {
      reset: reset, tick: tick, stop: function () { running = false; },
      left: function () { return left; },
      elapsed: function () { return CONFIG.gameSeconds - left; }
    };
  })();

  /* Anything bolted on top of the shell may rewrite a round's result before
     the end screen reads it — the web target's level layer turns the game's
     own star thresholds into the level's, and writes the progression off the
     same object. The motor registers none, and a playable ships an empty
     list. The hook runs after the score is settled and before anything is
     stored, so a filter sees the number the player actually made. */
  var resultHooks = [];
  function onResult(fn) { resultHooks.push(fn); }

  /* THE OUTRO — the beat between the last frame of the round and the end
     screen. A round used to cut straight from one to the other, and there is
     one thing that cannot be played on either side of that cut: the world
     itself reacting to how the round went. Slow motion is `Loop.rate`, so it
     needs a loop still turning; the end screen has none, and the round is over.

     So a layer above the motor may hold the frame for a beat: the clock is
     stopped (the round IS over, whatever is drawn over it), the loop is left
     running, and the end screen waits for the `done` the hook is handed. The
     web target's level layer registers one — three stars open the bonus, a
     missed objective burns — and the army layer another, the prisoner a won
     battle offers. They run IN ORDER OF REGISTRATION, each handed the next as
     its `done`, so the world has had its say before a card is laid over it. A
     playable registers none, which is the cut it always had.

     `ending` is the guard the delay makes necessary: for as long as the outro
     plays, the state is still "playing" and a game whose own update calls
     endRound again would end the round twice over. */
  var outroHooks = [], ending = false;
  function onOutro(fn) { outroHooks.push(fn); }
  /* …and `onReveal(fn)` holds the end screen's way out, the same way, at the
     other end of the reveal (EndScreen above). */
  function onReveal(fn) { EndScreen.onReveal(fn); }
  /* A layer's own beat of the end screen (EndScreen above, BEATS): `applies`
     says whether this round has it, `count` how many steps it takes, `play`
     runs it on its start. */
  function onEndBeat(id, spec) { EndScreen.beat(id, spec); }
  function runOutro(result, i) {
    if (i >= outroHooks.length || State !== "playing") { finishRound(result); return; }
    var called = false;                 // a second `done` from one hook is dropped
    outroHooks[i](result, function () { if (!called) { called = true; runOutro(result, i + 1); } });
  }

  // --- The single way a round ends ---------------------------------------
  // result: { title, variant, score, stars, rows, track }
  function endRound(result) {
    if (State === "end" || ending) return;
    ending = true;
    result = result || {};
    /* The clock stops at once — nothing about the outro is still the round —
       but the LOOP is left turning for it, and `finishRound` is what takes it
       down. */
    Round.stop();
    result.score = result.score == null ? Math.round(HUD.score()) : result.score;
    for (var i = 0; i < resultHooks.length; i++) resultHooks[i](result);
    runOutro(result, 0);
  }

  function finishRound(result) {
    /* Not "playing" any more means the outro was overtaken — the player left
       the round from the pause card while it played, or a second `done` came
       in after the first. Either way the end screen is no longer owed. */
    if (State !== "playing") return;
    Loop.stop(); Round.stop();
    /* The bed steps WELL back for the end screen — 30 % of its level, not the
       55 % it used to be. What happens here is a reveal read in silence: the
       title, then the score counting up, then a star and a stat row at a time,
       each with a cue of its own, and the music was still loud enough to sit
       on top of all of it. `startGame` and the web shell's MENU both unduck,
       so nothing has to put it back. */
    Music.duck(0.3, 0.8);
    var score = result.score;
    var best = Math.max(score, Store.get("bestScore", 0));
    Store.set("bestScore", best);
    setState("end");
    EndScreen.show({
      title: result.title || CONFIG.copy.gameOver,
      variant: result.variant || "",
      score: score,
      stars: result.stars,
      rows: result.rows || []
    });
    Ad.track("game_end", result.track || { score: score, best: best });
  }

