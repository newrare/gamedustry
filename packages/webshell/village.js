/*
  webshell — the VILLAGE: a game's front door drawn as a place.

  Loaded last of the web layer, after menu.js, and it is inert unless the game
  declares `web.village` in its manifest — which the builder injects as
  CONFIG.web.village. A game without one keeps the stacked menu exactly as it
  is; a game with one gets the same doors as BUILDINGS standing on a painted
  hub, and the player looks at where to go instead of reading it.

  IT IS A VIEW, AND IT IS THE ONE THE PLAYER LIVES ON.

    title  ->  VILLAGE  ->  map  ->  round  ->  score  ->  VILLAGE

  The title screen is unchanged — the same stacked menu it always was — and
  PLAY opens this instead of the map. From here the map is a building, and so
  are the collection, the shop, the ranking, the daily road and the options.
  Everything downstream then points back HERE rather than at the map or at the
  title: the band's house chip (`View.home`, which this file declares its base
  view to), the end screen's first button, and the ESCAPE that walks all the
  way out. The title screen becomes the front door a player comes through once
  a session, which is what a front door is.

  It never touches `#btn-start`. The motor's start button stays on the title
  screen where the motor put it — menu.js binds it to this view's `open()` for
  a game that has one — so `startGame`, the SPACE key and the user gesture
  `Sound.unlock()` rides on are all the ones they have always been, and this
  file has no idea any of them exist.

  THE FEET ARE THE ANCHOR, and the composition is in the 720x1280 design space
  like everything else inside `#frame`. `x` and `y` are the middle of a house's
  BASE — where it touches the ground, where its halo lies, what it turns
  around — and the houses are drawn in the order the manifest lists them, which
  the composer already sorted by `layer` and then by `y`: a house on a higher
  plane is in front of one on a lower, and within a plane the lower feet win.
  `layer` is absent from almost every house and means 0 — the feet answer on
  their own for anything that stands on the ground, and the field is for what
  does not: a cloud in front of the roofs, a fence behind them.
  Nothing here sets a z-index, and `village.css` explains why it must not.

  THE MANIFEST SAYS HOW, THIS FILE SAYS WHETHER. A house's `notify` names the
  pulse the BUILDING would use, `light` the one its HALO would — two fields and
  not one, so a mill can turn over a lit pad instead of choosing — with `every`
  / `delay` and `lightEvery` / `lightDelay` for how fast and how late each one
  is, and `badge` for where a number would sit. Whether there is anything to
  say is the shell's answer at runtime, and it comes from the meta layer (DOORS
  below). A house whose manifest names no pulse never pulses however much is
  waiting behind it, and a house with nothing waiting stays quiet however it
  was composed. Neither half guesses the other.

  THE WORDS ARE THE PLAYER'S. Every door carries its role's own word under its
  feet and every one of them is SHOWN, so a player opening the place for the
  first time is told what each building is. A switch in OPTIONS hides them all
  at once (menu.js, Settings.labels) for the player who knows the place — it
  is not a field of the composition, since a village where three buildings
  were named and three were not is the worst of both.

  WITH ONE EXCEPTION, AND IT IS DECLARED: `always` takes the question away.
  That house pulses because the composer wanted a building that moves — a
  beacon, a mill, a light that comes and goes — and it never waits on the meta
  layer for permission. Its badge still answers to what is waiting, because a
  number is about the number.

  A DOOR NOBODY BUILT MOSTLY DOES NOT MATTER. Six buildings is what an image
  model returns on one sheet, and the WALLET BAND over this view is already the
  door to four of them — the ranking, the shop, the collection and the map — so
  a village that skipped one of those skipped a second way to somewhere the
  player can already reach. HELP is the map's: level 0 opens it, on every
  board. The one hole worth plugging is OPTIONS, which nothing else carries,
  and it goes where the round's own switches go (`VW.cornerOnView`).

  ES5-ish on purpose, like the rest of the shell.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  if (!W) return;                       // not a web build

  var CONFIG = W.CONFIG;
  var SPEC = (CONFIG.web && CONFIG.web.village) || null;

  var VW = window.__VIEW__;
  var MENU = window.__MENU__;
  var MT = window.__META__ || null;

  function metaed() { return !!(MT && MT.active()); }

  function $(id) { return document.getElementById(id); }

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  /* ── 1. the doors ─────────────────────────────────────────────────────── */

  /* What is waiting behind a door, the word it wears and what a tap on it does
     are the SHELL's answers, not a painted hub's: packages/webshell/doors.js
     holds them, for this front and for any other. */
  var DOORS = window.__DOORS__;
  if (!DOORS) return;
  var waiting = DOORS.waiting, label = DOORS.label, doorOf = DOORS.open;

  /* WHO DRAWS THE HOME is the manifest's (docs/FRONTS.md). A front of its own
     package draws the same doors its own way, and this file then steps aside
     whole — unless the game asks to keep the painted hub as its home under
     that front, `web.home: "village"`: the hub then stands as it always did,
     with the title screen's two seconds in front of it, and the front dresses
     everything around it. The composition stays in the manifest either way,
     so switching is that one value. */
  var FRONTED = !!(CONFIG.web && CONFIG.web.front && CONFIG.web.front !== "village");
  if (FRONTED && CONFIG.web.home !== "village") return;
  if (!SPEC || !SPEC.houses || !SPEC.houses.length) return;

  /* ── 1b. the light, breathing ─────────────────────────────────────────── */

  /* A HUB IS PAINTED AT ONE HOUR AND IT STAYS THERE. Reading the player's real
     clock was the first answer to that and it was the wrong one: it is a
     difference nobody can SEE, because nothing moves while they are looking —
     the village at noon and the village at midnight are two pictures the
     player never holds side by side.

     So the scene BREATHES instead: it passes through its own painted light,
     out into warm, back through it and out into cold, over two minutes. All of
     it is keyframes (village.css), so there is no clock here, no interval and
     no formula — four custom properties and CSS does the rest. */
  var LIFE = SPEC.life || null;
  /* …AND IT IS OFF. Played on a phone (Android WebView, 2026-11-16), the
     breathing light was a full-frame layer re-composited on every frame — the
     ground under an animated filter, the sky blended over the houses — and
     the hub flickered, worst along its bottom edge; a lighter version made of
     plain veils flickered more. The scene is now the painting, the houses,
     their halos and the clouds, and nothing moves the light of the whole
     place. `life.cycle` stays in the manifests and is read by the composer;
     the shell ignores it until a version of it holds up on a phone. */
  var CYCLE = null;
  var skyNode = null, groundNode = null;

  function lightUp(node) {
    if (!CYCLE) return;
    node.style.setProperty("--vg-cycle", (CYCLE.seconds || 120) + "s");
    /* The amount the BRIGHTNESS travels and the amount the COLOUR does are two
       numbers from one: a tint at full strength over a scene already pushed a
       third of the way is two effects stacked, and the scene goes flat. */
    node.style.setProperty("--vg-amp", (CYCLE.amount * 0.5).toFixed(3));
    node.style.setProperty("--vg-amp-c", CYCLE.amount.toFixed(3));
    node.style.setProperty("--vg-warm", CYCLE.warm || "#ffcf8f");
    node.style.setProperty("--vg-cold", CYCLE.cold || "#16234f");
  }

  /* ── 2. the composition ───────────────────────────────────────────────── */

  var DEFAULT_HALO = { w: 1.1, h: 0.34, dy: 0.04 };
  var DEFAULT_BADGE = { dx: 0.32, dy: -0.62 };

  /* HOW LONG ONE TURN TAKES when the manifest does not say. They are not one
     number because they are not one gesture: a blink that took as long as a
     breath would not read as a blink, and `random` is long on purpose so its
     beat never lines up with a glance. `every` and `lightEvery` override them.

     TWO LISTS BECAUSE THERE ARE TWO FIELDS. `notify` moves the HOUSE and
     `light` works the halo under it, and a house may wear one of each — a mill
     turning over a lit pad. They were one list picked one at a time, and that
     was the bug: a building could be alive or lit and never both. */
  /* `cloud` is forty-eight seconds and not four because it is not a beat: it is
     one crossing of the whole frame, and a cloud that crosses in four seconds
     is a bird. The breath and the haze are divided out of it in CSS. */
  var PULSE_SECONDS = { float: 3.4, breath: 2.6, alert: 3.2, fade: 4, cloud: 48 };
  var LIGHT_SECONDS = { blink: 1.5, flicker: 2.4, random: 7 };

  /* A VILLAGE WRITTEN BEFORE THE SPLIT STILL READS. `breath: true` was the
     first spelling of a pulse, and `notify: "flicker"` the second — where the
     light and the house shared one field. Both are read as what they named,
     here and nowhere else, so the rest of this file only ever sees the two
     fields it has now. */
  function pulseOf(h) {
    var k = h.notify || (h.breath ? "breath" : null);
    return PULSE_SECONDS[k] ? k : null;
  }

  function lightOf(h) {
    var k = h.light || h.notify;
    return LIGHT_SECONDS[k] ? k : null;
  }

  function art(role) {
    return (CONFIG.art && CONFIG.art[role]) || null;
  }

  var box = null;              // #web-village
  var nodes = [];              // { spec, node, badge, word }
  var labelsOn = true;         // the player's switch, on until OPTIONS says so

  function build() {
    box = el("div"); box.id = "web-village";

    /* THE GROUND IS A LAYER OF THE VILLAGE, not a swap of the motor's. The
       shell has already dressed the intro with `background-phone` and the end
       screen reads the same node, so the hub is laid OVER it and the end
       screen keeps the painting it was composed against. A village that names
       no ground simply shows what was already there. */
    var ground = SPEC.ground && art(SPEC.ground);
    if (ground) {
      groundNode = el("div"); groundNode.id = "vg-ground";
      groundNode.style.backgroundImage = "url(" + ground + ")";
      lightUp(groundNode);
      box.appendChild(groundNode);
    }

    for (var i = 0; i < SPEC.houses.length; i++) house(SPEC.houses[i], i);

    /* THE SKY GOES OVER THE HOUSES, last of all, because light that stops at
       the buildings is a filter on a picture and light that crosses them is
       weather. No z-index: the houses have none either, so DOM order is the
       whole of it. */
    if (CYCLE) {
      skyNode = el("div"); skyNode.id = "vg-sky";
      lightUp(skyNode);
      box.appendChild(skyNode);
    }
  }

  function house(h, i) {
    /* AN EMPTY HOUSE IS A LIGHT AND NOTHING ELSE — a box placed over a lamp the
       hub was painted with, carrying a halo, a badge and a door without a cut
       of its own. Everything else needs a picture the build actually ships. */
    var empty = h.art === "empty";
    var src = empty ? null : art(h.art);
    if (!src && !empty) return;         // a role the build does not carry

    var pulse = pulseOf(h), lit = lightOf(h);

    var n = el("div", "vg-house" + (h.halo ? " lit" : "") + (empty ? " empty" : ""));
    if (pulse) {
      n.className += " n-" + pulse;
      /* HOW FAST AND HOW LATE, both the manifest's. The delay is what keeps
         two houses wearing the same pulse from beating as one object. */
      var turn = h.every || PULSE_SECONDS[pulse];
      n.style.setProperty("--pulse-dur", turn + "s");
      /* A CLOUD THAT NAMES NO DELAY IS ALREADY ON ITS WAY. Every crossing
         starts fully off the right edge, so a sky of three clouds composed
         without delays opens empty and stays that way for most of a minute.
         The negative lead is the same trick `l-random` uses one field along:
         an irrational stride so no two of them share a point, and negative so
         the cycle is under way rather than starting on the first frame. */
      var lead = h.delay || (pulse === "cloud" ? -((i * 0.618) % 1) * turn : 0);
      if (lead) n.style.setProperty("--pulse-delay", lead.toFixed(2) + "s");
      /* THE CLOUD'S TWO EXTRA FIELDS, and neither exists for any other pulse:
         `drift` is which way it goes — west by default, because that is the
         way weather reads on a painted scene — and `breathEvery` is the vapour
         working on its own clock instead of the crossing's over seven. */
      if (pulse === "cloud") {
        if (h.drift === "right") n.className += " d-right";
        if (h.breathEvery) n.style.setProperty("--breath-dur", h.breathEvery + "s");
      }
    }
    /* THE LIGHT IS THE OTHER FIELD, and it has its own two numbers: a mill
       turning every four seconds over a pad flickering on its own is two
       rhythms on purpose, and one pair of properties could not say it. */
    if (lit) {
      n.className += " l-" + lit;
      n.style.setProperty("--light-dur", (h.lightEvery || LIGHT_SECONDS[lit]) + "s");
      /* RANDOM's whole trick: one deterministic cycle, entered at a different
         point per house. The stride is irrational so no two of six share one,
         and it is negative so the cycle is already under way rather than
         starting on the first frame. */
      var lag = h.lightDelay || (lit === "random" ? -(i * 1.618 % 7) : 0);
      if (lag) n.style.setProperty("--light-delay", lag.toFixed(2) + "s");
    }
    /* AND WHEN, for both of them at once. A house set to pulse ALWAYS is
       scenery that moves — a mill, a beacon, a light that comes and goes — and
       it never waits on the meta layer for permission. Everything else runs
       only while something is waiting behind its door, which is `refresh()`
       below. */
    if (h.always) n.className += " beat";
    /* WHICH DOOR THIS IS, ON THE NODE. Nothing in this file reads it back —
       the click is bound to the role directly — but a house is otherwise
       identified only by the picture it happens to wear, so a hub is
       unreadable from outside: the view contract (tools/test/views.mjs) and
       anything else that has to find one door among twelve asks here. */
    n.setAttribute("data-role", h.role);
    if (h.mode) n.setAttribute("data-mode", h.mode);
    n.style.left = h.x + "px";
    /* THE VILLAGE IS STRETCHED, NOT GROWN. The hub is painted for 720x1280
       and every house stands on an island of it, so on a tall phone
       (`--frame-k` > 1, engine.js fitCanvas) the picture is stretched to the
       frame's height and everything that stands on it goes with it: the feet,
       the halo on the pad, the house itself (village.css, .vg-rot) and its
       tap area. What carries words — the name under the feet, the badge — is
       placed with it but never stretched. At 1280, k is 1 and nothing moves. */
    n.style.top = "calc(" + h.y + "px * var(--frame-k, 1))";
    /* THE PLACEMENT, AGAIN AND AS TWO NUMBERS CSS CAN READ. `left` and `top`
       cannot be reached from a keyframe, and `vg-drift` has to cancel them to
       carry a cloud across the frame from wherever it was dropped
       (village.css). Written for every house so a pulse picked later needs no
       second pass. */
    n.style.setProperty("--vg-x", h.x + "px");
    n.style.setProperty("--vg-w", h.w + "px");

    var halo = null;
    if (h.halo) {
      var hs = h.halo === true ? DEFAULT_HALO : h.halo;
      halo = el("div", "vg-halo");
      halo.style.width = (h.w * hs.w) + "px";
      halo.style.height = "calc(" + (h.w * hs.h) + "px * var(--frame-k, 1))";
      halo.style.marginTop = "calc(" + (h.w * (hs.dy || 0)) + "px * var(--frame-k, 1))";
      /* THE HALO'S OWN COLOUR, when the composer gave it one. A hub with six
         buildings under one accent reads as six copies of one object. */
      if (hs.color) halo.style.setProperty("--vg-halo", hs.color);
      n.appendChild(halo);
    }

    var body = el("div", "vg-body");
    body.style.width = h.w + "px";
    /* With no picture there is nothing to give the box a height, so the empty
       one is square: its size IS its hit area and the composer sizes it by
       looking at the pad it covers. */
    if (empty) body.style.height = h.w + "px";

    var rot = el("div", "vg-rot");
    if (h.rot) rot.style.setProperty("--vg-rot", h.rot + "deg");

    var inner = el("div", "vg-in");
    if (src) {
      var img = el("img", h.flip ? "flip" : "");
      img.src = src;
      img.alt = "";
      img.draggable = false;
      inner.appendChild(img);
    }
    rot.appendChild(inner);
    body.appendChild(rot);

    var badge = null;
    if (h.badge) {
      var b = h.badge === true ? DEFAULT_BADGE : h.badge;
      badge = el("div", "vg-badge");
      badge.style.left = (50 + b.dx * 100) + "%";
      // measured up from the feet, which is what the stretch scales
      badge.style.top = "calc(100% + " + (b.dy * 100) + "% * var(--frame-k, 1))";
      badge.hidden = true;
      body.appendChild(badge);
    }
    n.appendChild(body);

    /* THE DOOR — a button of its own, stretched over the house, so every one
       of them is reached by TAB and fired by ENTER exactly as the menu entry
       it stands for is. `play` is the one role with no entry in the door list:
       on a levelled game it starts the HIGHEST LEVEL the board has opened —
       never a free round nobody picked — and on a game with no levels it
       starts the round, which is the motor's, through the shell's own start. */
    var word = null;
    if (h.role !== "decor") {
      var hit = el("button", "vg-hit");
      hit.setAttribute("aria-label", label(h.role, h));
      hit.addEventListener("click", doorOf(h.role, h));
      body.appendChild(hit);

      /* THE WORD UNDER THE FEET, and it is the PLAYER'S switch rather than the
         composer's. The labels are on by default, so a player new to the place
         can tell the shop from the forge, and OPTIONS is where they go (menu.js,
         Settings.labels) — a player who knows the village turns them off once
         and keeps it that way. Every door carries one, which is why
         it is not a field of the composition: a village where three buildings
         were named and three were not is the worst of both. */
      word = el("div", "vg-label");
      word.hidden = !labelsOn;
      n.appendChild(word);
    }

    box.appendChild(n);
    nodes.push({ spec: h, node: n, badge: badge, word: word });
  }

  /* ── 3. what is loud right now ────────────────────────────────────────── */

  function refresh() {
    for (var i = 0; i < nodes.length; i++) {
      var it = nodes[i], n = waiting(it.spec.role);
      /* A house told to pulse ALWAYS keeps beating whatever is or is not
         waiting; the badge is the other half and is about the number alone, so
         it appears and goes on its own. */
      if (!it.spec.always) it.node.classList.toggle("beat", n > 0);
      if (it.badge) {
        it.badge.hidden = !n;
        it.badge.textContent = n > 99 ? "99+" : String(n);
      }
    }
  }

  function relabel() {
    for (var i = 0; i < nodes.length; i++) {
      var word = label(nodes[i].spec.role, nodes[i].spec);
      var b = nodes[i].node.querySelector(".vg-hit");
      if (b) b.setAttribute("aria-label", word);
      /* Shouted by the motor's own `upper`, like every other word this shell
         writes: a capital carries no accent, so "Cadeau du jour" reads CADEAU
         DU JOUR and never CADEAÙ. */
      if (nodes[i].word) nodes[i].word.textContent = W.upper(word);
    }
  }

  /* THE PLAYER'S OWN SWITCH. menu.js calls this from OPTIONS and once on boot,
     so a village built before the card was ever opened still opens on what was
     saved — and a call that lands before `build()` is why `labelsOn` is read
     there rather than written to a node that does not exist yet. */
  function setLabels(on) {
    labelsOn = !!on;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].word) nodes[i].word.hidden = !labelsOn;
    }
  }

  /* ── 4. mount ─────────────────────────────────────────────────────────── */

  function mount() {
    if (!MENU || !VW) return;           // the shell this one stands on is absent

    /* THE VIEW. It carries the band like every other one — which is also what
       makes it reachable from everywhere, since the house chip in that band is
       `View.home` and this file is what home now means. Its own chip is
       dropped while it stands bare (packages/webshell/meta.js, `bandDoors`),
       and comes back under a card. */
    /* The player's own switch, read once on the way up: menu.js applies it too,
       but only a village that was already loaded hears that call. */
    if (MENU.setting) setLabels(MENU.setting("labels"));

    /* Read only while the village is the screen ON TOP: the end screen's map
       lands on the village and opens over it in the same tick, and the LEVEL
       UP card read under it opened over the board's first fly-over. */
    function arrive() {
      if (!metaed()) return;
      setTimeout(function () { if (VW.top() === "village") MT.arrive(); }, 0);
    }

    VW.define("village", {
      build: build,
      node: function () { return box; },
      show: function () {
        refresh(); relabel();
        /* WHAT THE LAST ROUNDS' XP OWES THE PLAYER — the bar runs, then the
           card for a player level crossed (packages/webshell/meta.js,
           `arrive`). Deferred a tick: the view system raises the band AFTER
           `show` returns, and a bar that is not on screen yet measures zero
           and would swallow the reading. */
        arrive();
      },
      hud: true
    });
    VW.base("village");

    /* THE ONE DOOR NOTHING ELSE CARRIES. The band over this view already leads
       to the ranking, the shop, the collection and the map, and level 0 of
       that map opens the help — so a village that skipped one of those skipped
       a duplicate. OPTIONS has no second way in, so where it is not a building
       it is the corner control it is on every other screen. */
    var built = {};
    for (var i = 0; i < SPEC.houses.length; i++) built[SPEC.houses[i].role] = 1;
    VW.cornerOnView("village", built.options ? [] : ["options"]);

    /* Everything that can change what is waiting happens somewhere else and
       comes back here: a gift taken on the map, a sticker drawn in the album,
       a first star. */
    if (metaed()) MT.onChange(refresh);
    /* The language is rewritten rather than reloaded (menu.js, setLang), so
       the words a village carries follow it on the same beat. */
    if (VW.onChange) VW.onChange(function () {
      if (box) relabel();
      /* a room put away over the village: it is on top again */
      if (VW.top() === "village") arrive();
    });
  }

  /* menu.js registered first and therefore mounts first, which is what this
     file relies on: `window.__MENU__` and every node it puts on the intro are
     already there by the time this runs. */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();

  window.__VILLAGE__ = {
    /* Declared, not built: menu.js asks this before the first open, to decide
       what PLAY is. */
    active: function () { return true; },
    /* THE GROUND, FOR THE SCREENS THAT STAND ON IT. The shop and the collection
       are rooms of this place — the album is a door on the hub and the shop is
       the till inside it — so they wear the hub's own picture rather than the
       game's round backdrop (packages/webshell/view.js, `ground`). It is
       a SOURCE and not the node: the ground layer here carries the breathing
       light, which belongs to the village and to nothing else. */
    ground: function () { return (SPEC.ground && art(SPEC.ground)) || null; },
    open: function () { VW.go("village"); },
    isOpen: function () { return VW.isOpen("village"); },
    refresh: refresh,
    relabel: relabel,
    setLabels: setLabels
  };
})();
