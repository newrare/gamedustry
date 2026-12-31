/*
  webshell — the view system: what a screen IS, and what a modal is.

  Loaded FIRST of the web layer, before levels.js / meta.js / album.js /
  daily.js / menu.js, and it publishes the two handles they all read:
  window.__VIEW__ and window.__MODAL__. Like the rest of packages/webshell it
  is inert without window.__WEB__, so a playable never sees any of it.

  WHY IT EXISTS. This front end grew a screen at a time, and each one brought
  its own mount, its own backdrop, its own back arrow, its own idea of who is
  on top and its own music duck. Six screens meant six answers to the same six
  questions, and a seventh screen meant re-deciding all of them: the album and
  the shop had to be re-appended to the end of the frame because DOM ORDER was
  what decided which of two equal z-indexes won, ESCAPE meant a different thing
  in each file, and the bed was ducked to 0.4 by the map, to 0.35 by a panel
  and not at all by the end screen.

  So there are two kinds of thing in this shell and exactly two:

    A VIEW is a place the player goes — title, map, sticker, shop, ranking,
    score. One at a time is what they are looking at, they stack (the shop
    opens over the album, which opened over the map), and BACK peels one off.

    A MODAL is something that happens over wherever they are — options, help,
    leaving a round, a daily reward, an ad, a prize. It never replaces the
    screen under it, it is always on top of every view, and it is dismissed
    rather than navigated.

  Everything else in the web shell asks this file for both. What a view owns is
  its own CONTENT — what it paints and what it says. What it no longer owns:

    mounting          define(name, spec) once; this file appends, re-appends
                      on every open (which is what makes DOM order the stack
                      order and retires the re-append comment album.js carried)
                      and never has to be given a z-index per screen.
    the back arrow    one stack, one back(): it peels the top view, and the
                      view under it is whatever was under it.
    ESCAPE            one capture listener, in one order — the top modal, then
                      the top view, then whatever the round wants.
    the bed           ONE factor for everything this layer opens (DUCK below),
                      counted rather than toggled, so a card closing over the
                      end screen cannot raise a bed the motor ducked.
    the wallet band   the HUD is the view system's, not the map's: a view says
                      `hud: true` and the band is over it. See section 5.

  ES5-ish on purpose, like the motor and the rest of the shell: this runs in
  the same mobile WebViews.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  if (!W) return;                       // not a web build

  /* menu.js hands its dom helpers and its language over on mount, the way the
     map and the meta layer already get them — one `el` and one icon pack in
     this shell, not six. Until then this file uses its own three-line `el`,
     because it is loaded before menu.js exists. */
  var API = null;

  function $(id) { return document.getElementById(id); }
  function frame() { return $("frame"); }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* ── 1. the bed, counted ──────────────────────────────────────────────── */

  /* ONE FACTOR, and it is counted rather than toggled. Music.duck/unduck is a
     single global level with no stack of its own (packages/engine/engine.js),
     so two screens that both duck and both unduck raise the bed the moment the
     FIRST of them closes — and the end screen is worse than that: the motor
     ducks it there itself (shell.js, endRound), so a gift card closing over it
     used to hand the player a bed at full volume under a screen that is still
     being read.

     So: every view above the floor and every modal asks for the duck, the
     count is what decides, and what "no more askers" means is read off the
     motor's own state rather than assumed — on the end screen the floor is the
     motor's duck, everywhere else it is silence removed. */
  var DUCK = 0.4;                       // the one factor this layer applies
  var END_DUCK = 0.3;                   // what the motor applies on endRound
  var asking = 0;

  function bedDown() {
    asking++;
    if (asking === 1) W.Music.duck(DUCK, 0.25);
  }

  function bedUp() {
    if (asking === 0) return;
    asking--;
    if (asking > 0) return;
    if (W.state() === "end") W.Music.duck(END_DUCK, 0.4);
    else W.Music.unduck();
  }

  /* ── 1b. the round, held ──────────────────────────────────────────────── */

  /* EVERY CARD OVER A ROUND PAUSES IT, whoever opened it. It used to be the
     caller's job, and only the options, the help, the leave question, the
     notices and the surrender remembered it: a reward, a sticker, an
     officer's file opened over a live round let the world, the clock and the
     game's own update run on behind the scrim.

     The clock is the loop's (packages/engine/engine.js), so freezing the loop
     freezes the world, the timer and the game at once, and the last frame
     stays on the canvas. Counted like the bed, so two cards over one another
     resume nothing until the second has gone.

     The OUTRO is held too. The state is still "playing" while it plays
     (packages/shell/shell.js) and its slow motion is the loop turning at a
     crawl — which is still the game going on behind the three gift boxes or
     the prisoner's offer. The ramp that drives it (levels.js, `slowTo`) only
     writes `Loop.rate`, so it picks up where it was when the card goes.

     `era` is what a state change leaves behind: a round ending, or a new one
     starting, is a loop the motor has already stopped or restarted, and a
     card closing after that has nothing of its own to resume. */
  var holds = 0, era = 0;

  function hold() {
    if (W.state() !== "playing") return null;
    holds++;
    if (holds === 1) W.Loop.pause();
    var mine = era, done = false;
    return function () {
      if (done) return;
      done = true;
      if (mine !== era || holds === 0) return;
      holds--;
      if (holds === 0) W.Loop.resume();
    };
  }

  function unhold() { holds = 0; era++; }

  /* The motor resumes the loop when the tab comes back (packages/engine/
     engine.js, and packages/platform/web.js), which would un-pause a round
     frozen behind a card. Registered once the shell has mounted, after both
     of those, so it has the last word. */
  function guardVisibility() {
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && holds > 0) W.Loop.pause();
    });
  }

  /* ── 2. the modal ─────────────────────────────────────────────────────── */

  /* One implementation for every card this shell opens. It was five before —
     the note, the gift, the prize, the ad and the sticker reveal each built
     their own box, added their own `.on` on the next frame and removed
     themselves on their own timer (200 ms here, 220 ms there) — and the two
     panels of the menu were a sixth shape that was not even a card.

     THE CLASS NAMES ARE KEPT. A modal is `wm-modal` AND `mt-modal`, its card
     is `wm-card` AND `mt-card`: the first pair is what this file styles
     (view.css), the second is what every rule already written against the meta
     layer's cards still finds. Renaming them would have been a hundred
     selectors of churn in meta.css for no change on screen. */
  var modals = [];                      // the stack, bottom first

  var FADE = 220;                       // the one teardown delay

  /* What a tap on a dismissable card leaves alone: the nodes that DO
     something. `closest` still walks a target its own handler has just
     detached, so a control that repaints the card under the finger is
     found all the same. */
  var CONTROL = "button, a, input, select, textarea, label";

  /* THE NAME OF THE CROSS, for a reader that cannot see it. A card that can
     simply be put away wears the cross on its top-right corner (packages/
     shell/motor.css, CARD) and writes no line about it. */
  var STRINGS = {
    en: { close: "Close", more: "More below" },
    fr: { close: "Fermer", more: "La suite en dessous" }
  };
  W.Desk.table(STRINGS);       // a desk says "click" where a finger says "tap" (engine, Desk)
  var LANG = "en";
  function tapCopy(key) { return (STRINGS[LANG] || STRINGS.en)[key]; }

  /* THE SLOTS (motor.css, CARD): the cross, the tag, the eyebrow, the title,
     the body the caller fills, the tap line. All but the body are written
     HERE, in this order, so no card can put its title under its content or
     stand with no way to go away. `undefined` leaves a slot as it is, `null`
     or "" takes it off. A string is written as text and shouted through the
     motor's `upper`; a node is taken as it is. */
  function child(card, cls) {
    for (var c = card.firstChild; c; c = c.nextSibling) {
      if (c.classList && c.classList.contains(cls)) return c;
    }
    return null;
  }

  function slot(card, cls, tag, value, place) {
    var n = child(card, cls);
    if (value === undefined) return n;
    if (value === null || value === "") {
      if (n) card.removeChild(n);
      return null;
    }
    if (!n) {
      n = el(tag, cls);
      place(n);
    }
    if (typeof value === "string" || typeof value === "number") {
      n.textContent = cls === "mt-pin" ? String(value) : W.upper(String(value));
    } else {
      /* a copy, so one node can dress a card twice (the gift keeps its
         eyebrow through the reveal) */
      n.innerHTML = "";
      n.appendChild(value.cloneNode(true));
    }
    return n;
  }

  /* THE CROSS OR THE LINE. A card with no tap line wears the cross; a card
     with one does not, unless it asks for both (`cross: true`: a line that
     is an instruction, "Tap a day", on a card that can still be put away). */
  function setCross(h, on) {
    /* a card with no plate has no corner: the frame's (`bare`, below) */
    var host = h.bare ? h.box : h.card, n = child(host, "mt-x");
    if (!on) { if (n) host.removeChild(n); return; }
    if (!n) n = h.bare ? W.Cross.corner(host) : W.Cross.add(host);
    n.setAttribute("aria-label", tapCopy("close"));
  }

  function setSlots(h, s) {
    var card = h.card;
    if (!card || !s) return;
    var body = h.body;
    function before(ref) { return function (n) { card.insertBefore(n, ref()); }; }
    function titleOrBody() { return child(card, "mt-h") || body; }
    slot(card, "mt-pin", "i", s.badge, function (n) { card.insertBefore(n, card.firstChild); });
    slot(card, "mt-h", "h3", s.title, before(function () { return body; }));
    slot(card, "mt-eyebrow", "div", s.eyebrow, before(titleOrBody));
    slot(card, "mt-tap", "p", s.tap, function (n) { card.appendChild(n); });
    if (s.cross !== undefined) setCross(h, !!s.cross);
    else if (s.tap !== undefined) setCross(h, !s.tap);
    requestAnimationFrame(function () { fitTitles(h.box); });
  }

  /* `spec`:
       kind      a class on the box — `options`, `help`, `gift`, `ad`… It is
                 what the stylesheets dress, and what `Modal.top()` reports.
       eyebrow   the line over the title                         (optional)
       title     the title
       badge     the tag on the top-left corner, a number         (optional)
       tap       the last line, what a tap does — for a card whose tap does
                 something else than close ("Tap a box", "Tap to collect").
                 Left out, the card writes no line and wears THE CROSS on
                 its top-right corner instead: the cross and the veil around
                 the card put it away, the card itself does not.
       cross     true for a card that carries a tap line AND can be put
                 away (the line is an instruction: "Tap a day"); false for a
                 card with neither. Left out, it follows `tap` as above.
                 All five are rewritten later with `handle.set({...})`.
       bare      true for a card with NO PLATE — one object standing on the
                 veil (the codex's card, an officer's file). Nobody can see
                 where such a card ends, so its cross stands in the frame's
                 top-right corner and a tap anywhere but on a control puts
                 it away.
       fill      fill(body, close, handle) — the caller writes the card's
                 BODY, which is the one thing a card does not share with the
                 next. `handle.body` is the same node; `handle.card` is the
                 card around the slots, for a layer painted under all of it.
       height    the card's height in design px, for a card whose content
                 changes under the finger (a filter, a page) and must not
                 make the card jump. Left out — the default, and almost every
                 card — the card is the height of what it holds. With it, the
                 body takes the room the slots leave and scrolls inside it.
       card      false for a caller that wants the scrim and nothing else
                 (the gift ceremony deals its own three boxes over the frame).
       dismiss   true (the default) when a TAP puts it away: on the cross or
                 on the veil around the card for a card that wears the cross,
                 anywhere for a card that carries a tap line instead — never
                 on a control (`CONTROL` below), which answers for itself
                 (`way`, below). false for a card that asks a question: a tap
                 must never stand in for a choice.
       esc       whether ESCAPE closes it. It defaults to `dismiss` and is
                 named apart because the two are not the same question: the
                 loadout is not dismissed by a tap and IS closed by the key
                 — and by its cross, which on such a card is the key's twin —
                 while the three gift boxes answer to neither (a tap beside
                 them opens one of them instead: meta.js, `besideTap`).
       onHide    the moment it starts to go, while its node is still in the
                 document. A caller that has to take something BACK out of the
                 card uses this one: the help card borrows the motor's demo
                 stage, and `getElementById` cannot find a node inside a card
                 that has already been detached.
       onClose   after the node is gone.
       bed       false for a card that must not touch the music (the ad).

     Over a round, every card pauses it until it goes (section 1b); there is
     no field for it because there is no card that should not.
  */
  function open(spec) {
    spec = spec || {};
    var box = el("div", "wm-modal mt-modal " + (spec.kind || ""));
    var card = null, body = null;
    if (spec.card !== false) {
      card = el("div", "wm-card mt-card" + (spec.height ? " fixed" : ""));
      if (spec.height) card.style.height = spec.height + "px";
      body = el("div", "mt-body");
      card.appendChild(body);
      box.appendChild(card);
    }

    var mode = spec.dismiss !== false;
    var handle = {
      kind: spec.kind || "",
      box: box,
      card: card,
      body: body,
      dismiss: mode,
      bare: !!spec.bare,
      esc: spec.esc != null ? !!spec.esc : spec.dismiss !== false,
      close: function () { shut(handle); },
      set: function (s) { setSlots(handle, s); }
    };

    setSlots(handle, {
      eyebrow: spec.eyebrow, title: spec.title, badge: spec.badge,
      tap: spec.tap !== undefined ? spec.tap : null,
      cross: spec.cross
    });

    if (spec.fill) spec.fill(body || box, handle.close, handle);

    frame().appendChild(box);
    modals.push(handle);
    syncRest();
    if (spec.bed !== false) { handle.bed = true; bedDown(); }
    handle.release = hold();
    /* One frame on screen at opacity 0, so the transition has a start state to
       run from: a node appended and classed in the same frame animates from
       nothing at all in every engine this shell runs in. */
    requestAnimationFrame(function () { fitTitles(box); box.classList.add("on"); });
    /* A card is rewritten in place more than once — the gift's boxes become
       the reveal, a reward card changes its title — so the fit follows the
       card's children rather than running once. */
    if (card && window.MutationObserver) {
      handle.watch = new MutationObserver(function () {
        requestAnimationFrame(function () { fitTitles(box); });
      });
      handle.watch.observe(card, { childList: true });
    }
    if (card) handle.more = moreCue(card);

    box.addEventListener("click", function (e) {
      if (handle.dismiss) {
        if (way(e, box)) handle.close();
        return;
      }
      /* A card no tap dismisses but ESCAPE closes (the loadout, the album's
         viewer): its cross is the key's twin. A card closed to both that
         puts itself away (meta.js, `tapOut`) reads its own cross through
         `way`, since what it does on the way out is its own. */
      if (handle.esc && e.target.closest && e.target.closest(".mt-x")) handle.close();
    });

    handle.onHide = spec.onHide || null;
    handle.onClose = spec.onClose || null;
    notify();
    door("open");
    return handle;
  }

  /* IS THIS TAP THE WAY OUT? One rule for every card, whoever listens — the
     modal itself for a card it dismisses, or a card that puts itself away
     and has something to do on the way (a reward to pay, a page to turn).

     A control answers for itself, on the card or standing on the veil (the
     wipe under the options, which asks twice and would otherwise close the
     card on the first) — `closest` still walks a target its own handler has
     just detached. The cross is the way out by definition. Then, a card that
     WEARS the cross is put away by it and by the veil around the card, and a
     tap on the card itself does nothing: a thumb scrolling a page, missing
     a switch or reading a list must not close what it is reading. A card
     with no cross carries a line that says what a tap does, and there a tap
     anywhere does it. */
  function way(e, box) {
    var t = e.target;
    if (!t || !t.closest) return true;
    if (t.closest(".mt-x")) return true;
    if (t.closest(CONTROL)) return false;
    var card = child(box, "mt-card");
    /* no card, a card with a tap line, or a card with no plate (its cross
       is the frame's, not its own): anywhere */
    if (!card || !child(card, "mt-x")) return true;
    /* on the card — or on a node the card has just repainted under the
       finger, which is no longer anywhere and was on the card */
    return !card.contains(t) && box.contains(t);
  }

  /* THERE IS MORE BELOW. A card whose body scrolls showed nothing of it: the
     last line sat flush on the card's foot and read as the end of the card. So
     every card watches its own scrolling part — the body of a card of a
     fixed height, the rows of a panel, anything marked `data-scroll` — and
     while there is still something under the fold it wears a chevron that
     bobs at the foot of that part, above a footer the part pins to its own
     bottom (`data-foot`, the guide's previous / contents / next). It goes the
     moment the end is reached, and a tap on it scrolls on — it is a control,
     so that tap is never the one that closes the card.

     Checked on a short debounce rather than per frame: a card that counts a
     figure up rewrites its text sixty times a second, and each check reads a
     layout. */
  function moreCue(card) {
    var cue = el("button", "mt-more kb-arc",
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
    cue.type = "button";
    cue.setAttribute("aria-label", tapCopy("more"));
    card.appendChild(cue);
    var target = null, timer = 0, dead = false;
    function scroller() {
      var list = card.querySelectorAll(".mt-body, .web-pbody, [data-scroll]");
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (n.scrollHeight <= n.clientHeight + 4) continue;
        var oy = window.getComputedStyle(n).overflowY;
        if (oy === "auto" || oy === "scroll") return n;
      }
      return null;
    }
    /* How much of what the part SHOWS is still under the fold, in the card's
       own px. The scroll left is not that: a guide page ends on its padding
       and a gap, and a part that overflows by those alone hid nothing — the
       cue then stood over a page read to its last word. So the ink is
       measured — the text and the pictures, never a box's padding — against
       the bottom of the window, less the footer pinned over it. Only walked
       when the scroll left is short: past that, something is under the fold. */
    function hidden(foot, k) {
      var left = target.scrollHeight - target.clientHeight - target.scrollTop;
      if (left <= 8) return 0;
      if (left > 96) return left;
      var edge = target.getBoundingClientRect().bottom - (foot ? foot.getBoundingClientRect().height : 0);
      var ink = -Infinity, r, i;
      var walker = document.createTreeWalker(target, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      var range = document.createRange();
      for (var n = walker.nextNode(); n; n = walker.nextNode()) {
        if (foot && foot.contains(n)) continue;
        if (n.nodeType === 3) {
          if (!/\S/.test(n.nodeValue)) continue;
          range.selectNodeContents(n);
          var rs = range.getClientRects();
          for (i = 0; i < rs.length; i++) if (rs[i].height) ink = Math.max(ink, rs[i].bottom);
        } else if (/^(IMG|CANVAS|SVG|VIDEO|PICTURE)$/i.test(n.tagName)) {
          r = n.getBoundingClientRect();
          if (r.height) ink = Math.max(ink, r.bottom);
        }
      }
      if (range.detach) range.detach();
      return ink === -Infinity ? 0 : (ink - edge) / k;
    }
    function update() {
      timer = 0;
      if (dead) return;
      target = scroller();
      var on = false, cr, k = 1, foot = null;
      if (target) {
        /* the card is scaled into the frame, and it is scaling in while it opens */
        cr = card.getBoundingClientRect();
        k = card.offsetHeight ? cr.height / card.offsetHeight : 1;
        foot = target.querySelector("[data-foot]");
        on = hidden(foot, k) > 6;
      }
      if (on) {
        /* where the part ends, in the card's own px */
        var tr = target.getBoundingClientRect();
        var bottom = (tr.bottom - cr.top) / k - (foot ? foot.offsetHeight : 0);
        cue.style.top = Math.round(bottom - 62) + "px";
      }
      cue.classList.toggle("on", on);
    }
    function later() { if (!timer && !dead) timer = setTimeout(update, 90); }
    card.addEventListener("scroll", later, true);
    card.addEventListener("load", later, true);
    window.addEventListener("resize", later);
    var mo = window.MutationObserver ? new MutationObserver(later) : null;
    if (mo) mo.observe(card, { childList: true, subtree: true });
    cue.addEventListener("click", function (e) {
      e.stopPropagation();
      if (target) target.scrollBy({ top: Math.round(target.clientHeight * 0.7), behavior: "smooth" });
    });
    later();
    setTimeout(later, 420);                 // once the card has scaled in and its fonts are set
    return {
      stop: function () {
        dead = true;
        if (timer) clearTimeout(timer);
        if (mo) mo.disconnect();
        card.removeEventListener("scroll", later, true);
        card.removeEventListener("load", later, true);
        window.removeEventListener("resize", later);
      }
    };
  }

  /* THE TITLE IS ONE LINE, AT THE SIZE THE CARD LEAVES IT. The motor's own
     `Fit.box` — measure and scale DOWN, never up — against the width the card
     gives the heading, so the stylesheet can ask for a title's size and not
     for the size the longest title in the longest language happens to fit at.
     Under the floor a title wraps instead: two lines read, a clipped one does
     not. */
  var TITLE_FLOOR = 32;
  function fitTitles(box) {
    if (!W.Fit || !box.parentNode) return;
    var hs = box.querySelectorAll(".mt-h");
    for (var i = 0; i < hs.length; i++) {
      var n = hs[i];
      n.classList.remove("wrap");
      W.Fit.box(n, TITLE_FLOOR);
      if (n.scrollWidth > n.clientWidth + 1) n.classList.add("wrap");
    }
  }

  function shut(handle) {
    var i = modals.indexOf(handle);
    if (i < 0) return;                  // already closed: closing twice is a no-op
    modals.splice(i, 1);
    if (handle.watch) { handle.watch.disconnect(); handle.watch = null; }
    if (handle.more) { handle.more.stop(); handle.more = null; }
    if (handle.bed) bedUp();
    /* While it is still in the document: see `onHide` above. */
    if (handle.onHide) handle.onHide();
    handle.box.classList.remove("on");
    setTimeout(function () {
      if (handle.box.parentNode) handle.box.parentNode.removeChild(handle.box);
      /* The round comes back once the card is gone, not while it fades. */
      if (handle.release) { handle.release(); handle.release = null; }
      if (handle.onClose) handle.onClose();
    }, FADE);
    notify();
    door("close");
  }

  /* CLOSES, AND SAYS WHETHER IT DID. It is the force: the stack shutting
     itself down uses it, and so does anything that has to empty the layer. It
     is NOT what a key calls — `escape` below is — because the two answer
     different questions, and a `closeTop` that reported "handled" without
     closing anything is a loop waiting to happen for any caller that drains
     the stack with it. */
  function closeTopModal() {
    var m = modals[modals.length - 1];
    if (!m) return false;
    m.close();
    return true;
  }

  function anyModal() { return modals.length > 0; }

  function topModal() {
    var m = modals[modals.length - 1];
    return m ? m.kind : null;
  }

  /* EVERY DOOR IS HEARD, AND HERE RATHER THAN BY ITS CALLER. A card or a view
     going up plays the kit's `open`, coming down its `close` — once, for all
     of them, so no screen of the shell opens in silence and none has to
     remember to say so. The engine makes a door the quietest thing there is:
     any other role played in the same task replaces it (a reward card says
     "reward"), and a stack peeled in one go is one door (Sound.ui,
     packages/engine/engine.js). The floor plays none: a round starting or an
     end screen arriving has its own entrance, and a door under it is noise. */
  var quiet = 0;
  function door(role) {
    if (!quiet && W.Sound && W.Sound.ui) W.Sound.ui(role, 0.4);
  }

  /* ── 3. the view stack ────────────────────────────────────────────────── */

  /* A view is registered once and opened as often as it likes. The owner keeps
     its own DOM — this file never writes a screen's content — and hands over
     the five things that used to be answered per screen.

     `spec`:
       node()    the view's own element. Built on the first open through
                 `build`, then reused; it belongs to the owner.
       build()   optional, called once before the first `node()`.
       show()    the owner paints. Called AFTER the node is on screen, so
                 anything it measures measures.
       hide()    the owner stops. Called before the class comes off.
       hud       true, false or "auto" — see section 5.
       decor     what Decor.dress puts around it, or nothing.
       bed       false for a view that must not duck (the title screen: its
                 own bed IS the screen).
  */
  var defs = {};                        // name → spec
  var stack = [];                       // names, bottom first
  var Z_BASE = 34;                      // the first view; the rest climb from it
  var watchers = [];

  /* WHAT IS COVERED STOPS MOVING. Every view stays mounted under the one on
     top of it, the title screen under all of them, and every one of them
     kept its animations running for nobody: the village's halos, its sky and
     its breathing light under a sheet, the logotype under the village. On a
     phone that is GPU work under the very layer that is being slid or faded
     in, and it is where the sheet's glitches came from. A view under another
     — or under a card — wears `wv-under`, and the frame wears `wv-covered`
     while anything at all covers the title screen; view.css and menu.css
     pause what is under those. */
  function syncRest() {
    var top = modals.length ? -1 : stack.length - 1;
    for (var i = 0; i < stack.length; i++) {
      var s = defs[stack[i]];
      var n = s && s.built !== false && s.node ? s.node() : null;
      if (n) n.classList.toggle("wv-under", i !== top);
    }
    var f = frame();
    if (f) f.classList.toggle("wv-covered", stack.length > 0 || modals.length > 0);
  }

  function notify() {
    syncRest();
    for (var i = 0; i < watchers.length; i++) watchers[i](stack[stack.length - 1] || null);
  }

  /* THE SCREEN ON TOP IS BEING LEFT, one way or the other: what the motor's
     log holds as news of THAT screen — a refusal, a confirmation — is news no
     more, and the dot on the "!" stops answering for it (packages/shell/
     shell.js, Notify, IT KEEPS A LOG). Called before the stack moves, so a
     line the next view says as it shows is not passed with the old one's. A
     card is not a screen: it opens and closes over the same one. */
  function leaving() { if (W.Notify && W.Notify.pass) W.Notify.pass("screen"); }

  function define(name, spec) { defs[name] = spec; }

  function nodeOf(name) {
    var s = defs[name];
    if (!s) return null;
    if (s.build && !s.built) { s.built = true; s.build(); }
    return s.node();
  }

  function isOpen(name) { return stack.indexOf(name) >= 0; }

  /* Opening a view that is already in the stack does not stack it twice: it
     peels whatever is over it instead, which is what a door back to a screen
     the player is already standing under has to mean (the wallet's chips are
     doors both ways — album → shop → album). */
  function go(name, opts) {
    var spec = defs[name];
    if (!spec) return;
    var at = stack.indexOf(name);
    if (at >= 0) {
      while (stack.length > at + 1) back();
      return;
    }
    var node = nodeOf(name);
    if (!node) return;
    /* ONE ROOM AT A TIME OVER THE VILLAGE. Every room of the place — the map,
       the collection, the shop, the ranking, the barracks — is a door to the
       others (the band's chips, a sheet's map button), and stacking each one
       over the last left the player with three sheets to pull down to get home
       again. So a view opened where the village stands in the stack REPLACES
       whatever was over it: the village and one room, never more, and a sheet
       pulled down or an ESCAPE is home. Peeled quietly — one door, the one
       that opens. A game with no village keeps the stack it always had. */
    var hub = base ? stack.indexOf(base) : -1;
    if (hub >= 0 && name !== base && stack.length > hub + 1) {
      quiet++;
      while (stack.length > hub + 1) back();
      quiet--;
    }
    /* THE STACK OWNS THE Z-ORDER, and it has to: DOM order alone only settles
       a tie, and these four screens were written with three different
       z-indexes (the map 34, the ranking 35, the album and the shop 36). Every
       one of them is a door to the others, so the map opened from the album
       arrived UNDERNEATH it — appended last, and still 34 against 36. The
       depth is what decides now, written on the node as it goes up and taken
       off as it comes down; the stylesheets keep their own value, which is
       what makes each screen a stacking context of its own.

       Re-appended as well, so the DOM says the same thing the z-index does. */
    frame().appendChild(node);
    node.style.zIndex = String(Z_BASE + stack.length);
    if (node.__sheet) arrive(node.__sheet);
    node.classList.add("on");
    leaving();
    stack.push(name);
    if (spec.bed !== false) bedDown();
    if (spec.show) spec.show(opts || {});
    if (spec.decor) W.Decor.dress(node, spec.decor);
    syncHud();
    notify();
    door("open");
  }

  function back() {
    var name = stack.pop();
    if (!name) return false;
    leaving();
    var spec = defs[name];
    if (spec.hide) spec.hide();
    var node = spec.node();
    if (node) {
      node.classList.remove("on");
      node.style.zIndex = "";
      W.Decor.clear(node);
    }
    if (spec.bed !== false) bedUp();
    syncHud();
    notify();
    door("close");
    return true;
  }

  /* Down to the floor — what a round starting, or a state change, does to
     every screen that was open in front of it. */
  /* HOME IS NOT ALWAYS THE TITLE SCREEN. A game with a VILLAGE
     (packages/webshell/village.js) puts a place between the title and the map,
     and that place is where the player lives: the band's house chip, the end
     screen's first button and the ESCAPE that walks all the way out all mean
     "the village" there, and the title screen becomes the front door you come
     through once. `base` is that view's name, declared by whoever owns it, and
     null everywhere else — where home still means peeling the stack to
     nothing. */
  var base = null;

  function setBase(name) { base = name || null; }

  /* THE BASE VIEW AS THE BOTTOM OF THE STACK. Where the title screen is never
     shown (menu.js, `direct`) there is nothing under the home to come back
     to, so ESCAPE stops ON it: the key is swallowed rather than peeling the
     one view the player lives on off a screen they were never shown. */
  var rooted = false;
  function setRoot(on) { rooted = !!on; }

  function home() {
    if (!base) { clear(); return; }
    var at = stack.indexOf(base);
    if (at >= 0) { while (stack.length > at + 1) back(); return; }
    clear();
    go(base);
  }

  function clear() { while (stack.length) back(); }

  /* The floor is the motor's own state, and this layer never fights it: a
     round starting or an end screen arriving closes every view and every card
     that was open over the screen they replace — ALL of them, the base view
     included: a round is not played under a village. */
  function floor(state) {
    unhold();                           // the motor has stopped or restarted the loop
    if (state === "intro") return;      // the title screen is the floor itself
    quiet++;
    clear();
    while (closeTopModal());
    quiet--;
  }

  /* ── 4. keys, in one order ────────────────────────────────────────────── */

  /* ESCAPE used to mean five things in four files, each one guarding against
     the other four (`if (esc && metaed() && AL.anyOpen())`, `if (esc && open)`,
     `if (esc && levelled() && LV.isOpen())`). The stack already knows the
     answer: whatever is on top is what a press closes. menu.js calls this
     first and only handles what it comes back false for — the round's own
     pause, which is not a screen at all. */
  function escape() {
    var m = modals[modals.length - 1];
    if (m) {
      /* A card that answers to no key still SWALLOWS it: the three gift boxes
         are a choice a key does not make — least of all one the screen
         underneath would act on. (A TAP beside them opens one: meta.js,
         `besideTap`.) */
      if (m.esc) m.close();
      return true;
    }
    if (rooted && base && stack.length === 1 && stack[0] === base) return true;
    if (stack.length) return back();
    return false;
  }

  /* ── 5. the HUD band ──────────────────────────────────────────────────── */

  /* WHAT THE PLAYER CARRIES, DRAWN ONCE. The wallet component was already one
     (MT.wallet, packages/webshell/meta.js) but it was mounted by whoever
     wanted it: the map's header, the album's header, the shop's header and a
     transient layer on the end screen — four hosts, four positions, four
     opinions about which chips are doors, and nothing at all on the two
     screens in between.

     So the band belongs to the view system: one node, filled once by whoever
     knows what a wallet is (`hudMount`), and shown over a view that says it
     carries one. A view declares:

       hud: true     the band is up for as long as the view is
       hud: "auto"   the band is DOWN, and comes up only when something flies
                     into it — the end screen, where a chip that appears is
                     part of what the screen is saying and a chip standing
                     there through the reveal is furniture. Meta calls
                     hudShow() when it pays and hudHide() when it is done.
       nothing       no band. The title screen and the ranking carry none: one
                     is the game's front door and the other writes its own
                     figures at full size.

     The ROUND is not a view and never shows it: the top band is the game's,
     all of it, and the thirteen fill it differently (CLAUDE.md). */
  var hudBox = null, hudFill = null, hudAuto = false;
  var BAND_H = 56;                      // what a header under it has to clear
  var CHIP_H = 48;                      // a chip's height at rest (view.css)

  /* ── 5b. rows that fill their width ─────────────────────────────────────

     THE BUTTONS TAKE THE ROOM THEIR ROW LEAVES. The band at the top, a
     sheet's bar and the round's foot bar are each ONE line of controls across
     a frame that is always 720 wide, and they were drawn at one size for the
     worst case — so on a fresh save, or a sheet with two tabs, half the line
     was a spring or a gap, and every button was a small target on a phone. A
     row is now measured at its NATURAL width (every spring at its least, the
     probe classes in view.css) and scaled up by the room left, uniformly —
     text, icons and height together, nothing stretched — up to ROW_MAX, and
     never down: a row already full stays as drawn. */
  var ROW_MAX = 1.4;

  function natural(row) {
    row.classList.add("fit-probe");
    var w = row.scrollWidth;
    row.classList.remove("fit-probe");
    return w;
  }
  function rowScale(room, need) {
    return need > 0 ? Math.max(1, Math.min(ROW_MAX, room / need)) : 1;
  }
  function setZoom(n, k) { if (n) n.style.zoom = k === 1 ? "" : String(k); }

  /* THE BAND: both rows at the one scale the standing row allows, so a chip
     is the same size whichever row is up, and the transient row's flights
     land on the chip they aim at. The header under it is moved down by what
     the chips grew (`--wh-band`). */
  function fitBand() {
    var full = hudBox.querySelector(".mt-band.full");
    if (!full) return 1;
    setZoom(full, 1);
    var cs = window.getComputedStyle(hudBox);
    var room = hudBox.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var k = rowScale(room, natural(full));
    var rows = hudBox.querySelectorAll(".mt-band");
    for (var i = 0; i < rows.length; i++) setZoom(rows[i], k);
    return k;
  }

  /* A SHEET'S BAR: the tabs and the controls after them, at one scale; the
     bar's own padding and the inset under it are not scaled. */
  function fitBar(S) {
    if (!S || !S.nav || S.nav.hidden) return;
    var parts = [S.tabsBox, S.ctls];
    for (var i = 0; i < parts.length; i++) setZoom(parts[i], 1);
    var cs = window.getComputedStyle(S.nav);
    var pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    var k = rowScale(S.nav.clientWidth - pad, natural(S.nav) - pad);
    for (var j = 0; j < parts.length; j++) setZoom(parts[j], k);
  }

  /* THE ROUND'S FOOT BAR: the pill and its "!" on the left, the controls on
     the right, scaled as one from their bottom corners (`--foot-k`,
     view.css). It is measured ONCE, before any round: `Layout.foot` is where a
     game's instruments stop, and it moves with the bar's height, so it is
     settled before a world is laid out on it rather than under one. The pill
     is counted at its least width (236) with its "!" (gap + 62) whether or
     not a notice has shown it yet.

     ONE HEIGHT, ONE GAP, THE WHOLE WIDTH. Every element of the row is FOOT_H
     tall and FOOT_GAP from its neighbour (`--foot-gap`, view.css), and the
     pill is the spring: `layFoot` gives it the width the others leave, so the
     row ends on both margins whatever is in it — four controls or three, the
     "!" up or not yet. */
  var footK = 0;
  var FOOT_PAD = 26, FOOT_H = 62, FOOT_BREATH = 12, FOOT_GAP = 14;
  var PILL_W = 236, PILL_MIN = PILL_W + FOOT_GAP + FOOT_H;
  function fitFoot() {
    if (footK || !ctlBar) return;
    var was = ctlBar.hidden;
    ctlBar.style.visibility = "hidden";
    ctlBar.hidden = false;
    var right = ctlBar.offsetWidth;
    var one = ctlBar.querySelector(".web-ctl");
    var btnW = one ? one.offsetWidth : 0;
    ctlBar.hidden = was;
    ctlBar.style.visibility = "";
    if (!right || !btnW) return;
    /* The round's own two — the way out, and the guide where there is one —
       are added as the round starts (cornerExtra), after this has run: they
       are counted here at the size of the buttons already in the row. */
    var extras = ctlExtra && ctlExtra.children.length ? 0 : (window.__GUIDE__ ? 2 : 1);
    if (extras) right += extras * btnW + (extras - 1) * FOOT_GAP;
    // the pill is the level layer's, and it stands on every round of a game
    // that declares levels — read off the manifest, not off a node built later
    var C = W.CONFIG || {};
    var left = C.web && C.web.levels ? PILL_MIN : 0;
    var view = W.view || { w: 720 };
    /* the gap between the pill's group and the controls is the row's own,
       scaled with it; the scale is kept at the three decimals the style
       sheet is handed, so the pill's width is worked out on the same number */
    footK = +rowScale(view.w - 2 * FOOT_PAD, left + right + (left ? FOOT_GAP : 0)).toFixed(3);
    var f = frame();
    if (f) f.style.setProperty("--foot-k", String(footK));
    var foot = Math.round(FOOT_PAD + FOOT_H * footK + FOOT_BREATH);
    var lay = (W.CONFIG && W.CONFIG.layout) || {};
    if (lay.footHeight && lay.footHeight !== foot) {
      lay.footHeight = foot;
      /* the motor lays the frame out again on a resize, and a game's
         onResize is called with it: nothing is laid on it yet */
      try { window.dispatchEvent(new Event("resize")); } catch (e) {}
    }
    layFoot();
  }

  /* THE PILL TAKES WHAT THE ROW LEAVES. Read in the bar's own px, before its
     scale: the frame's width between the two margins, less the controls as
     they stand, less the "!" once a notice has put it up, less one gap for
     each. Called whenever one of those changes — the round's controls going
     in, the "!" showing (meta.js) — and it only ever moves the pill's right
     edge: `--foot-k`, and `Layout.foot` with it, are settled before a round
     and stay put. */
  function layFoot() {
    var f = frame();
    if (!f || !footK || !ctlBar || ctlBar.hidden) return;
    var right = ctlBar.offsetWidth;
    if (!right) return;
    var log = document.querySelector("#lv-hud .mt-round-log");
    var view = W.view || { w: 720 };
    var room = (view.w - 2 * FOOT_PAD) / footK - right - FOOT_GAP;
    if (log && !log.hidden) room -= FOOT_H + FOOT_GAP;
    f.style.setProperty("--foot-pill", Math.max(PILL_W, Math.floor(room * 10) / 10) + "px");
  }

  function buildHud() {
    if (hudBox) return;
    hudBox = el("div"); hudBox.id = "web-hud";
    hudBox.hidden = true;
    frame().appendChild(hudBox);
    if (hudFill) hudFill(hudBox);
  }

  function hudMount(fn) {
    hudFill = fn;
    if (hudBox) fn(hudBox);
  }

  function hudMode() {
    var name = stack[stack.length - 1];
    return (name ? defs[name].hud : floorHud()) || false;
  }

  /* The floor has a band of its own only on the end screen, and only while
     something is being paid into it. */
  function floorHud() { return W.state() === "end" ? "auto" : false; }

  function syncHud() {
    if (!hudFill) return;               // a game with no wallet has no band
    buildHud();
    var mode = hudMode();
    var want = mode === "auto" ? hudAuto : !!mode;
    /* WHICH INSTRUMENT, not just whether. The band holds both — the standing
       wallet and the transient one the end screen is paid into — and the class
       is what says which of the two this screen carries, so neither has to be
       built and thrown away between screens. */
    hudBox.className = want ? ("on hud-" + (mode === "auto" ? "auto" : "full")) : "";
    hudBox.hidden = !want;
    /* THE BAND TAKES NO ROOM AND HAS TO BE GIVEN SOME. It is a layer over the
       frame, so a header under it would be read through it — one number over
       another. `--wh-band` is what every view's header and scroll band start
       below, and it is 0 on a game with no wallet, where there is no band to
       clear. One declaration, four screens. */
    var k = want ? fitBand() : 1;
    var f = frame();
    if (f) f.style.setProperty("--wh-band", want ? Math.round(BAND_H + CHIP_H * (k - 1)) + "px" : "0px");
  }

  function hudShow() { hudAuto = true; syncHud(); }
  function hudHide() { hudAuto = false; syncHud(); }

  /* ── 6. the corner controls ───────────────────────────────────────────── */

  /* OPTIONS AND HELP, FROM ANYWHERE. They were two entries of the title menu
     and nothing else, so a player standing on the map who wanted the music off
     had to go back to the title screen for it, and the one place the rules are
     written was a panel of a screen they had already left. They are modals
     now, and the pair of buttons that opens them is in the bottom-right corner
     of every surface but the title screen — which has them as menu entries,
     because a front door lists what is behind it.

     The round adds one more, in front of the pair: the way out. That is the
     corner a playable has nothing to put in, and the whole difference between
     the round being an ad and the round being a game the player owns. */
  var ctlBar = null, ctlExtra = null;
  var ctlItems = [];                    // what buildCorner was given, in order
  var ctlLabels = {};                   // the latest cornerLabels, by name

  function buildCorner(items) {
    ctlItems = ctlItems.concat(items);
    for (var s = 0; s < sheets.length; s++) fillCtls(sheets[s]);
    if (!ctlBar) {
      ctlBar = el("div"); ctlBar.id = "web-ctls";
      frame().appendChild(ctlBar);
      ctlExtra = el("div", "web-ctl-extra");
      ctlBar.appendChild(ctlExtra);
    }
    for (var i = 0; i < items.length; i++) addCtl(items[i]);
    syncCorner();
    /* measured again whenever buttons are added — menu.js hands them over in
       more than one call at boot, all of it before any round */
    footK = 0;
    setTimeout(fitFoot, 0);
  }

  function addCtl(item) {
    var b = el("button", "btn btn-icon btn-sm web-ctl", API ? API.bicon(item.icon) : "");
    b.setAttribute("aria-label", item.label || "");
    b.addEventListener("click", item.on);
    b.setAttribute("data-ctl", item.name || item.icon);
    ctlBar.appendChild(b);
    return b;
  }

  /* The round's own controls, put in front of the pair and taken away again:
     the buttons on this bar whose meaning depends on where the player is.
     One item or a list of them, in the order they stand. */
  function cornerExtra(items) {
    if (!ctlBar) return;
    ctlExtra.innerHTML = "";
    if (!items) return;
    if (!(items instanceof Array)) items = [items];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var b = el("button", "btn btn-icon btn-sm web-ctl", API ? API.bicon(item.icon) : "");
      b.setAttribute("aria-label", item.label || "");
      if (item.name) b.setAttribute("data-extra", item.name);
      b.addEventListener("click", item.on);
      ctlExtra.appendChild(b);
    }
    layFoot();
  }

  /* Frame-wide, because the pair is drawn twice: once in this corner, and
     once in the bar of every sheet (section 6b). */
  function cornerLabels(map) {
    for (var k in map) if (map.hasOwnProperty(k)) ctlLabels[k] = map[k];
    var f = frame();
    if (!f) return;
    var all = f.querySelectorAll("[data-ctl]");
    for (var i = 0; i < all.length; i++) {
      var k = all[i].getAttribute("data-ctl");
      if (map[k]) all[i].setAttribute("aria-label", map[k]);
    }
  }

  /* THE ONE WAY HOME, WHERE THE BAND IS NOT THERE TO BE IT. A view's way out
     is the band's LEVEL CHIP — first in the row, on every screen, where the
     player is already looking — and a header carries no button at all. But a
     game with no `web.meta` has no band, and then a view with no button is a
     screen with no way off it: twelve of the thirteen reach their map from
     PLAY and would never reach the title screen again.

     So the rule is one sentence with one branch in it: there is always exactly
     one way home, and it is the level chip where there is a band and this
     button where there is not. `banded()` is what a view asks. */
  function banded() { return !!hudFill; }

  function homeButton(label) {
    var b = el("button", "btn btn-icon btn-sm web-home", API ? API.bicon("home") : "");
    b.setAttribute("aria-label", label || "");
    b.addEventListener("click", home);
    return b;
  }

  /* THE CORNER IS THE ROUND'S, AND ONLY THE ROUND'S. Every other surface has
     somewhere of its own to say the same things: the title screen lists
     OPTIONS and HELP as menu entries, the map's level 0 opens the help card,
     and a view already carries four doors in the band over it. Two more
     controls on top of those is a fifth and a sixth thing in a corner the
     player is not looking at — while in a ROUND there is nothing else at all,
     which is the whole difference between a playable, where the round IS the
     ad, and a game the player owns. */
  /* ...WITH ONE BRANCH, AND THE VILLAGE IS WHY IT EXISTS. A village is a view
     whose content is six buildings, and there are more doors than an image
     model puts on one sheet — so a village that did not build OPTIONS has
     nowhere to put the switches, while every other door it skipped is already
     a chip in the band over it. `cornerOnView` is that hole plugged: the bar
     comes up on ONE named view, carrying only what it is given.

     It is still not a second corner bar: it is this one, showing a subset. */
  var ctlView = null, ctlNames = null;

  function cornerOnView(name, names) {
    ctlView = (names && names.length) ? name : null;
    ctlNames = ctlView ? names : null;
    syncCorner();
  }

  function syncCorner() {
    if (!ctlBar) return;
    /* The motor's state stays "intro" under every view this shell stacks — it
       knows nothing about them — so what a view's corner is gated on is the
       TOP of the stack, not the state. */
    var onView = !!ctlView && stack[stack.length - 1] === ctlView;
    ctlBar.hidden = !(W.state() === "playing" || onView);
    var all = ctlBar.querySelectorAll("[data-ctl]");
    for (var i = 0; i < all.length; i++) {
      all[i].hidden = onView && ctlNames.indexOf(all[i].getAttribute("data-ctl")) < 0;
    }
    layFoot();
  }

  /* ── 6b. the sheet ────────────────────────────────────────────────────── */

  /* ONE FRAME FOR EVERY VIEW THAT IS A ROOM OF THE PLACE — the collection, the
     shop, the ranking and the barracks' four. They were seven screens with
     seven headers: a title at 38 px here and 40 there, a count where a title
     was, a segmented bar under the band on two of them and nothing on the
     rest, and three copies of the function that dresses the hub behind them.
     Chosen in lab/view-frame.html (proposal C, "sheet"), and it is five layers
     and nothing else:

       .wv-bg       the hub's own ground, under ONE veil (--wv-veil)
       .wv-sheet    a sheet risen out of the bottom edge, under the band
         .wv-head     the title, one line, measured — and one line under it
         .wv-body     the owner's content, the one region that scrolls
         .wv-bar      the TABS, and the options / help pair after a filet

     The owner fills the body and names its pages; this file owns the rest.
     A view with one page has no tab bar — a single tab is a label, not a
     choice — and keeps home, help and options on their own at the right of
     the bar.

     THE PAIR IS NOT THE FOOT BAR. #web-ctls is still the round's (section 6);
     what a sheet carries is the same two items, drawn into its own bar,
     because a player on the collection who wants the music off should not
     have to walk back to the village for it. */
  var sheets = [];

  /* THE HUB FIRST, where the game has a village: these are rooms of that
     place, so they stand on the picture the player just walked off. Then the
     scene the menu is dressed with, then a picture the game embeds, then the
     gradient its SKIN paints the page with. `window.__VILLAGE__` is read here
     rather than captured at load: village.js is the last file of the web
     layer, and this runs on a view's first open, long after all of it. */
  function ground(bg) {
    var VG = window.__VILLAGE__;
    var hub = VG && VG.ground ? VG.ground() : null;
    if (hub) {
      bg.style.backgroundImage = "url(" + hub + ")";
      /* STRETCHED AS THE VILLAGE IS, never cropped: on a tall phone the hub
         is stretched to the frame (village.css, #vg-ground), and a room laid
         on a `cover` of it showed a zoomed copy of the place the player had
         just left. At 1280 the two are the same picture. A home that lays
         its scene another way says so (`groundFit`): the room wears the
         ground exactly as the home does, whichever front drew it. */
      bg.style.backgroundSize = VG.groundFit || "100% 100%";
      return;
    }
    var art = W.Art ? W.Art.src(W.Art.sceneKey()) : null;
    if (art) { bg.style.backgroundImage = "url(" + art + ")"; return; }
    var images = (W.ASSETS && W.ASSETS.images) || {};
    var src = images.bg || images.bg1 || null;
    if (src) { bg.style.backgroundImage = "url(" + src + ")"; return; }
    var cs = window.getComputedStyle(document.body);
    if (cs.backgroundImage && cs.backgroundImage !== "none") bg.style.backgroundImage = cs.backgroundImage;
    bg.style.backgroundColor = cs.backgroundColor;
    bg.classList.add("flat");
  }

  /* `spec`:
       id, cls   the view's own id and class, which its stylesheet dresses
       tag       the element, `div` by default
       body      an element of the owner's to be the body, or nothing
       fixed     true for a body that must not scroll (the album is ONE
                 screen: the machine over twenty tiles)
       home      the label of the home button a game with no band gets
  */
  function sheet(spec) {
    spec = spec || {};
    var box = el(spec.tag || "div", "wv-screen" + (spec.cls ? " " + spec.cls : ""));
    if (spec.id) box.id = spec.id;
    var bg = el("div", "wv-bg");
    box.appendChild(bg);

    var pane = el("div", "wv-sheet");
    var head = el("header", "wv-head");
    var title = el("h2", "wv-title", "");
    var sub = el("p", "wv-sub", "");
    head.appendChild(title);
    head.appendChild(sub);
    pane.appendChild(head);

    var body = spec.body || el("div");
    body.classList.add("wv-body");
    if (spec.fixed) body.classList.add("fixed");
    pane.appendChild(body);

    var bar = el("nav", "wv-bar");
    var tabs = el("div", "wv-tabs");
    var ctls = el("div", "wv-ctls");
    /* THE MAP, then help, then options — the bottom-right corner is where a
       thumb already is. The way home is the band's house chip, top left, on
       every view (packages/webshell/meta.js, `bandRow`), so this slot is the
       one door a room of the place needs most and the band only offers as a
       count: the climb. `mapped` is read here and not at load — the band is
       raised by meta.js and the level layer by levels.js, both long before a
       sheet's first open.

       A game with no band keeps the HOUSE here, since nothing else would lead
       home, and a band with no map keeps it too: there is always exactly one
       way home, never two. It is `web-home` like the button a bandless view
       wears, because it is the same door: View.home, the village where there
       is one and the title screen otherwise. */
    var LVL = window.__LEVELS__;
    var mapped = banded() && !!(LVL && LVL.active());
    var hb = el("button", "wv-ctl " + (mapped ? "web-map" : "web-home"),
                API ? API.bicon(mapped ? "map" : "home") : "");
    hb.setAttribute("aria-label", mapped ? (ctlLabels.map || "") : (ctlLabels.home || spec.home || ""));
    hb.setAttribute("data-ctl", mapped ? "map" : "home");
    hb.addEventListener("click", mapped ? function () { LVL.open(); } : home);
    ctls.appendChild(hb);
    bar.appendChild(tabs);
    bar.appendChild(ctls);
    pane.appendChild(bar);
    box.appendChild(pane);

    var S = {
      box: box, bg: bg, sheet: pane, head: head, title: title, sub: sub,
      body: body, nav: bar, tabsBox: tabs, ctls: ctls,
      btn: {}, order: [], cur: null, grounded: false,

      /* The title is shouted here, the line under it is written as it is. */
      setHead: function (t, s) {
        title.textContent = W.upper(t || "");
        sub.textContent = s || "";
        sub.hidden = !s;
        fitTitle(S);
      },

      /* `list` is [{ key, label, icon }], in the order they read; `pick`
         answers a tap with the key, and the owner repaints — which is what
         calls `light` below, so the bar never says a page the body is not on. */
      pages: function (list, pick) {
        tabs.innerHTML = "";
        S.btn = {}; S.order = [];
        if (list.length > 1) {
          for (var i = 0; i < list.length; i++) tabs.appendChild(tabButton(S, list[i], pick));
        }
        syncBar(S);
      },

      relabel: function (list) {
        for (var i = 0; i < list.length; i++) {
          var b = S.btn[list[i].key];
          if (b) b.querySelector(".wv-tl").textContent = W.upper(list[i].label);
        }
      },

      /* Lights one page, and slides the body in from the side it is on. Not
         on the first call after an open: a view arriving on another page than
         the one it was left on is an arrival, not a page change. */
      light: function (key) {
        var prev = S.cur;
        S.cur = key;
        for (var k in S.btn) if (S.btn.hasOwnProperty(k)) {
          S.btn[k].classList.toggle("on", k === key);
          S.btn[k].setAttribute("aria-pressed", k === key ? "true" : "false");
        }
        if (prev == null || prev === key) return;
        var dir = S.order.indexOf(key) > S.order.indexOf(prev) ? "l" : "r";
        body.classList.remove("wv-in-l", "wv-in-r");
        void body.offsetWidth;          // restart the animation
        body.classList.add("wv-in-" + dir);
      }
    };
    box.__sheet = S;
    sheets.push(S);
    pull(S);
    fillCtls(S);
    frame().appendChild(box);
    return S;
  }

  function tabButton(S, item, pick) {
    /* `pic` is a tab's own picture, as markup carrying `.wv-ti` — for a page
       whose pictogram is neither a stroke nor a piece of the shell (the
       tower's stack of the game's own bricks) */
    var b = el("button", "wv-tab",
      (item.pic || (API ? API.bicon(item.icon, "wv-ti") : "")) + '<span class="wv-tl">' + W.upper(item.label) + "</span>");
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { pick(item.key); });
    S.btn[item.key] = b;
    S.order.push(item.key);
    return b;
  }

  /* The same items the corner was given, and the same handlers: one options
     card and one help card, whichever of the two bars opened it. */
  function fillCtls(S) {
    if (S.itemsIn || !ctlItems.length || !API) { syncBar(S); return; }
    S.itemsIn = true;
    for (var i = 0; i < ctlItems.length; i++) {
      var item = ctlItems[i], name = item.name || item.icon;
      var b = el("button", "wv-ctl", API.bicon(item.icon));
      b.setAttribute("aria-label", ctlLabels[name] || item.label || "");
      b.setAttribute("data-ctl", name);
      b.addEventListener("click", item.on);
      S.ctls.appendChild(b);
    }
    syncBar(S);
  }

  function syncBar(S) {
    S.nav.classList.toggle("tabbed", S.order.length > 1);
    /* three pages or more: a front whose tabs are a row of pills has no room
       for every word, and keeps the lit one's (front-casual/topbar.css) */
    S.nav.classList.toggle("many", S.order.length > 2);
  }

  /* Whether a view stands in a sheet — what the band asks before it drops its
     house chip, since the sheet's bar carries the house instead. */
  function sheeted(name) {
    var s = defs[name];
    var n = s && s.built !== false && s.node ? s.node() : null;
    return !!(n && n.__sheet);
  }

  var TITLE_SHEET_FLOOR = 30;
  function fitTitle(S) {
    if (!W.Fit || !S.box.classList.contains("on")) return;
    W.Fit.box(S.title, TITLE_SHEET_FLOOR);
  }

  /* What go() does to a sheet before its owner paints: the hub is read once,
     the pair is drawn if the corner came after the build, and the page the
     view is left on stops being the one a slide is measured from. */
  function arrive(S) {
    if (!S.grounded) { S.grounded = true; ground(S.bg); }
    unpull(S);
    fillCtls(S);
    S.cur = null;
    S.body.classList.remove("wv-in-l", "wv-in-r");
    // measured once the screen is up: it is still display:none here
    requestAnimationFrame(function () { fitBar(S); fitTitle(S); });
  }

  /* ── 6c. the pull ─────────────────────────────────────────────────────── */

  /* THE GRIP IS A PROMISE, AND THIS KEEPS IT. A sheet rises out of the bottom
     edge with a grip on its top rim, which is how a phone says "pull me down
     to put me away" — so a sheet pulled down goes, and the screen under it
     comes back: the same back() as ESCAPE, one view peeled off.

     Where the pull may start: the header always (it scrolls nothing), the
     body only while it is scrolled to its top — a finger going down a list
     that is not at its top is reading the list. An upward or a sideways move
     is never the sheet's (the list scrolls, a carousel turns), and the bar is
     left out: it is a row of buttons, and nothing under a thumb there should
     move. A control that drags on its own opts out with `data-nopull`.

     TOUCH EVENTS AND NOT POINTER EVENTS, on purpose. Inside the body the
     browser owns vertical panning, and the moment it decides a finger is a
     scroll it CANCELS the pointer — a pull that works on the header and dies
     on the list. A touchmove, prevented before the browser decides, keeps the
     gesture. The mouse gets the same gesture on a desktop, so a sheet can be
     dragged away there too. */
  var PULL_SLOP = 10;                   // design px before a move is a gesture
  var PULL_SHUT = 0.22;                 // share of the sheet's height that puts it away
  var PULL_FLICK = 1;                   // design px per ms that puts it away at any depth
  var PULL_BACK = 300, PULL_GONE = 220; // ms: the snap back, the exit

  function now() { return new Date().getTime(); }

  /* The view on top IS this sheet: a pull on anything under it never runs. */
  function onTop(S) {
    var name = stack[stack.length - 1];
    return !!name && defs[name].node() === S.box && !modals.length;
  }

  function pull(S) {
    var pane = S.sheet, g = null, swallow = false;

    function scrolled(n) {
      for (; n && n !== pane; n = n.parentNode) if (n.scrollTop > 0) return true;
      return false;
    }

    function begin(x, y, target) {
      if (g || !target || !target.closest || !onTop(S)) return;
      if (target.closest(".wv-bar, input, select, textarea, [data-nopull]")) return;
      if (!target.closest(".wv-head") && scrolled(target)) return;
      var r = pane.getBoundingClientRect();
      g = {
        x: x, y: y, k: pane.offsetHeight ? r.height / pane.offsetHeight : 1,
        on: false, dy: 0, t: now(), v: 0
      };
    }

    /* True while the move is the sheet's, so the caller prevents it. */
    function track(x, y) {
      if (!g) return false;
      var dx = (x - g.x) / g.k, dy = (y - g.y) / g.k;
      if (!g.on) {
        if (Math.abs(dx) > PULL_SLOP && Math.abs(dx) > Math.abs(dy)) { g = null; return false; }
        if (dy < -PULL_SLOP) { g = null; return false; }
        /* Claimed from the first pixel down, before the browser can make it
           an overscroll; it only MOVES the sheet past the slop. */
        if (dy <= PULL_SLOP) return dy > 0;
        g.on = true;
        S.box.classList.remove("wv-settle");
        S.box.classList.add("wv-held", "wv-pulling");
      }
      var d = Math.max(0, dy), t = now();
      if (t > g.t) g.v = g.v * 0.4 + ((d - g.dy) / (t - g.t)) * 0.6;
      g.dy = d; g.t = t;
      place(d);
      return true;
    }

    function finish() {
      if (!g) return;
      var was = g;
      g = null;
      if (!was.on) return;
      S.box.classList.remove("wv-pulling");
      swallow = true;
      setTimeout(function () { swallow = false; }, 0);
      var h = pane.offsetHeight || 1;
      /* a finger that stopped before letting go is not flicking */
      var v = now() - was.t > 90 ? 0 : was.v;
      var shut = was.dy > h * PULL_SHUT || (v > PULL_FLICK && was.dy > PULL_SLOP * 3);
      S.box.classList.add("wv-settle");
      if (!shut) {
        place(0);
        setTimeout(function () { S.box.classList.remove("wv-settle"); }, PULL_BACK);
        return;
      }
      S.box.classList.add("wv-gone");
      place(h);
      /* A pull puts EVERY room away, not just this one: where the village is
         in the stack it is home, whatever stood between (section 3, `go`). */
      setTimeout(function () {
        if (onTop(S)) { if (base && isOpen(base)) home(); else back(); }
        unpull(S);
      }, PULL_GONE);
    }

    /* The sheet follows the finger and the ground under it thins with the
       distance, so the screen the pull goes back to is already showing
       through by the time the finger lets go. */
    function place(d) {
      var h = pane.offsetHeight || 1;
      pane.style.transform = d ? "translate3d(0," + d + "px,0)" : "";
      var a = d ? String(Math.max(0, 1 - d / h)) : "";
      for (var n = S.box.firstChild; n; n = n.nextSibling) {
        if (n !== pane && n.style) n.style.opacity = a;
      }
    }
    S.place = place;

    pane.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { g = null; return; }
      begin(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }, { passive: true });
    pane.addEventListener("touchmove", function (e) {
      if (e.touches.length !== 1) { if (g && g.on) finish(); g = null; return; }
      if (track(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });
    pane.addEventListener("touchend", finish);
    pane.addEventListener("touchcancel", finish);

    function mmove(e) { if (track(e.clientX, e.clientY)) e.preventDefault(); }
    function mup() {
      window.removeEventListener("mousemove", mmove);
      window.removeEventListener("mouseup", mup);
      finish();
    }
    pane.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      begin(e.clientX, e.clientY, e.target);
      if (!g) return;
      window.addEventListener("mousemove", mmove);
      window.addEventListener("mouseup", mup);
    });

    /* The button a pull started on is not pressed by the pull letting go. */
    S.box.addEventListener("click", function (e) {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);
  }

  /* Back to rest, with no motion: what a sheet is before it rises again.
     `wv-held` is what stopped the rise from replaying under the finger, and
     taking it off here is what lets the next open rise. */
  function unpull(S) {
    S.box.classList.remove("wv-held", "wv-pulling", "wv-settle", "wv-gone");
    if (S.place) S.place(0);
  }

  /* ── 6d. the carousel ─────────────────────────────────────────────────── */

  /* ONE CARD AT A TIME, AT FULL SIZE, turned like a carousel: the barracks'
     collection (army.js) and the codex (codex.js) both stand on it. The
     cards stand in one row and the middle one is read, the others step
     back, shrink and lean away. A finger turns it and a release snaps it;
     the pointer is captured only once it has moved, so a tap on a card is
     still a tap on that card.

     IT IS BUILT FOR A PHONE, which is why it is not a row of every card.
     A book is up to 120 cards, each a full card of DOM with its own picture,
     gradients, masks and shadows, and the sheet it stands in is ONE layer
     (view.css, THE SHEET, ON A PHONE): a card moved by script without a
     layer of its own re-rasters the whole sheet, every frame of a drag, and
     a book built whole decodes 120 portraits before the first is seen. So:
       - only the cards within WINDOW steps of the middle are in the
         document, built the first time they come near it (`build(i)`) and
         kept for the next pass — out of 120, eleven at most;
       - while it moves (a finger, then the snap) the cards are layers of
         their own (`moving`, will-change), so a drag is compositing and no
         raster; at rest they are not, so the card read is re-rastered sharp
         at its own size, never the blurred copy of a smaller one;
       - a finger is read once a frame, never once an event;
       - a card that is not the middle one holds its animations still (a
         legendary's foil), and every card does while it moves.
     The stage opts out of the sheet's pull (`data-nopull`): a sideways
     swipe that drifts down is the carousel's, not a sheet being put away.

     opt: { count, at, step (design px of pitch), skip (selector a press on
     which is not a swipe — the arrows), build(i) → the card's node,
     pick(i) (a card to bring to the middle), open(i, node) (the middle card,
     tapped) }. Returns { go(i), step(d) }. */
  var CAR_WINDOW = 5.5;                 // steps from the middle kept in the document
  var CAR_SETTLE = 450;                 // ms after the last move: back to rest (the transition is .38 s)

  function carousel(stage, opt) {
    var n = opt.count, STEP = opt.step || 230;
    var nodes = [], cur = Math.max(0, Math.min(n - 1, opt.at || 0));
    var x0 = null, base = 0, moved = false, k = 1, raf = 0, want = 0, rest = 0;
    stage.classList.add("vw-car");
    stage.setAttribute("data-nopull", "");

    function clampF(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function node(i) {
      if (!nodes[i]) {
        var b = opt.build(i);
        b.classList.add("vw-cc");
        b.addEventListener("click", tapAt(i));
        nodes[i] = b;
      }
      return nodes[i];
    }
    function tapAt(i) {
      return function () {
        if (moved) return;
        if (i !== cur) opt.pick(i);
        else if (opt.open) opt.open(i, nodes[i]);
      };
    }
    function spread(a) { return a <= 1 ? STEP * a : a <= 2 ? STEP + 125 * (a - 1) : STEP + 125 + 80 * (a - 2); }
    function place(pos) {
      var fresh = [], mid = Math.round(pos);
      for (var j = 0; j < n; j++) {
        var b = nodes[j], d = j - pos, a = Math.abs(d);
        if (a > CAR_WINDOW) {
          if (b && b.parentNode) b.parentNode.removeChild(b);
          continue;
        }
        if (!b || !b.parentNode) {
          b = node(j);
          b.classList.add("nt");            // lands where it stands, no slide from the middle
          stage.appendChild(b);
          fresh.push(b);
        }
        var s = d < 0 ? -1 : d > 0 ? 1 : 0;
        var sc = a <= 1 ? 1 - 0.3 * a : Math.max(0.3, 0.7 - 0.18 * (a - 1));
        var st = b.style;
        st.transform = "translateX(" + (s * spread(a)).toFixed(1) + "px) translateY(" + (a * 26).toFixed(1) + "px) scale(" +
          sc.toFixed(3) + ") rotate(" + (s * Math.min(a, 2) * 4).toFixed(2) + "deg)";
        st.opacity = a > 3.2 ? 0 : a < 0.5 ? 1 : Math.max(0, 1 - 0.28 * a);
        st.zIndex = 100 - Math.round(a * 10);
        st.pointerEvents = a > 2.5 ? "none" : "";
        st.visibility = a > 3.4 ? "hidden" : "";
        b.classList.toggle("mid", j === mid);
      }
      if (fresh.length) {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            for (var f = 0; f < fresh.length; f++) fresh[f].classList.remove("nt");
          });
        });
      }
    }
    /* Layers while it moves, none at rest (see above). */
    function motion() {
      stage.classList.add("moving");
      clearTimeout(rest);
      rest = setTimeout(function () {
        if (x0 == null) stage.classList.remove("moving");
      }, CAR_SETTLE);
    }

    place(cur);

    stage.addEventListener("pointerdown", function (e) {
      if (opt.skip && e.target.closest && e.target.closest(opt.skip)) return;
      x0 = e.clientX; base = cur; moved = false;
      /* the frame is scaled to the screen: client px back into design px */
      k = stage.offsetWidth ? stage.getBoundingClientRect().width / stage.offsetWidth : 1;
    });
    stage.addEventListener("pointermove", function (e) {
      if (x0 == null) return;
      var dx = (e.clientX - x0) / k;
      if (!moved && Math.abs(dx) > 8) {
        moved = true;
        stage.classList.add("drag");
        motion();
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a pointer already gone */ }
      }
      if (!moved) return;
      want = clampF(base - dx / STEP, -0.4, n - 0.6);
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; place(want); });
    });
    function release(e) {
      if (x0 == null) return;
      var dx = (e.clientX - x0) / k;
      x0 = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      stage.classList.remove("drag");
      if (!moved) return;
      motion();
      var to = clampF(Math.round(base - dx / STEP), 0, n - 1);
      if (to === cur) place(cur);
      else opt.pick(to);
      setTimeout(function () { moved = false; }, 0);
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);

    return {
      go: function (i) { cur = i; motion(); place(i); },
      step: function (d) { opt.pick(clampF(cur + d, 0, n - 1)); }
    };
  }

  /* ── 7. the module ────────────────────────────────────────────────────── */

  watchers.push(syncCorner);

  window.__VIEW__ = {
    /* menu.js hands the dom helpers and the icon pack over before anything
       defines a view, so the corner controls can be drawn with the same
       pictograms every other screen uses. */
    mount: function (api) { API = api; guardVisibility(); },

    define: define,
    go: go,
    back: back,
    home: home,
    base: setBase,
    root: setRoot,
    clear: clear,
    floor: floor,
    escape: escape,
    top: function () { return stack[stack.length - 1] || null; },
    depth: function () { return stack.length; },
    isOpen: isOpen,
    onChange: function (fn) { watchers.push(fn); },

    banded: banded,
    homeButton: homeButton,
    sheet: sheet,
    sheeted: sheeted,
    carousel: carousel,
    ground: ground,

    hudMount: hudMount,
    hudShow: hudShow,
    hudHide: hudHide,

    corner: buildCorner,
    cornerExtra: cornerExtra,
    cornerLabels: cornerLabels,
    cornerOnView: cornerOnView,
    cornerSync: syncCorner,
    footFit: layFoot
  };

  window.__MODAL__ = {
    open: open,
    closeTop: closeTopModal,
    any: anyModal,
    top: topModal,
    count: function () { return modals.length; },
    /* Is the round frozen behind a card? (section 1b) */
    held: function () { return holds > 0; },
    /* Is this tap the way out of the card in `box`? (`way`, section 1) —
       for a card that puts itself away. */
    way: way,
    /* the language of the cross's name and of the "more below" cue; menu.js
       calls it with the rest of the shell */
    setLang: function (code) { if (STRINGS[code]) LANG = code; },
    /* For a caller that rewrites a title outside the card's own children. */
    fit: function (h) { if (h && h.box) fitTitles(h.box); }
  };
})();
