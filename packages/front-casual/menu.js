/*
  front-casual — the HOME: a round Play under the thumb, the doors on an arc
  around it, the painting left clear above (lab/mobile-menu.html, D · Dock).

  IT IS THE VIEW THE SHELL CALLS "village". A front's home is defined under
  that name, declared the base view and published as `window.__VILLAGE__`
  (docs/FRONTS.md), so PLAY, the way home from every room, the end screen's
  first button and ESCAPE all lead here without the shell knowing which front
  drew it.

  THE DOORS ARE THE SHELL'S (`window.__DOORS__`): their words, what waits
  behind each one and what a tap does. This file decides where they stand:

    the arc     the five every game of the meta layer shares — the shop, the
                album, the levels, the ranking, the daily gift
    the rails   what a game brings of its own — a codex, the barracks' five,
                a mode. A game with none has no rail.
    Play        the one button that shines, wearing the level it starts

  The options are the gear of the top bar (topbar.js), where a mobile player
  looks for them, so they are not a door here.

  Behind the buttons runs the TOY (toy.js): the stickers the player owns, as
  the day's own plaything. It takes no door's tap and this file only tells it
  when the home is built and when it is come to.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ) return;
  /* the game kept its painted hub as the home (`web.home: "village"`): the
     shell's village is the view "village", and this file draws nothing */
  if (!CZ.ownHome) return;

  var W = CZ.W, WEB = CZ.WEB, VW = CZ.VW, MENU = CZ.MENU, DOORS = CZ.DOORS, LV = CZ.LV, MT = CZ.MT;
  var el = CZ.el, opt = CZ.opt, art = CZ.art, shellArt = CZ.shellArt, imgTag = CZ.imgTag, $ = CZ.$;
  var S = CZ.SPEC.menu || {};

  /* A door's PICTURE, in the order the manifest asks for: the game's own
     houses (the cuts its village adopted, read off `web.village`, so nothing
     is declared twice), the shell's painted pieces, a pictogram. Each one
     falls back to the next where the build does not carry it.

     A door of the ARC — the five every game shares — wears a house only where
     the village gave it a BUILDING (a `home*` cut): a small object standing
     in for the daily gift reads worse than the shell's painted box. A door of
     the RAILS is the game's own section, and nothing of the shell says what a
     mode or a codex of THIS game is, so it wears whatever the village stood
     on that door, building or object — and each mode its own, since two modes
     are two doors under one role. */
  var OWN = { cards: 1, deck: 1, infirmary: 1, prison: 1, recruit: 1, defense: 1, mode: 1 };
  function doorKey(o) { return o.role === "mode" ? "mode:" + o.mode : o.role; }
  var HOUSE = (function () {
    var out = {}, hs = (WEB.village && WEB.village.houses) || [];
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i], k = h.role && h.role !== "decor" ? doorKey(h) : "";
      if (!k || out[k] || !art(h.art)) continue;
      if (OWN[h.role] || /^home/.test(h.art)) out[k] = h.art;
    }
    return out;
  })();
  var PIECE = { map: "star", shop: "coinPile", album: "sticker", ranking: "trophy", daily: "giftClose01", cards: "puzzle" };
  var GLYPH = { map: "map", shop: "store", album: "sticker", ranking: "trophy", daily: "gift", cards: "deck",
                deck: "deck", infirmary: "heal", prison: "lock", recruit: "crown", defense: "shield", mode: "rocket" };

  /* A SECTION THE VILLAGE DREW NO PICTURE FOR — a codex whose door is a lamp
     of the painted hub (`art: "empty"`) — names its own in the manifest:
     `web.casual.menu.pics`, `{ "cards": "joker05", "mode:fast": "decor05" }`,
     a door (or `mode:<key>`) to one of the game's own cuts. It wins over the
     house, so a door can wear something else here than on the hub. */
  var PICS = S.pics || {};

  function picture(spec) {
    var how = opt(S, "icons", "painted"), role = spec.role, k = doorKey(spec);
    if (how !== "glyphs" && PICS[k] && art(PICS[k])) return { html: imgTag(art(PICS[k])), house: true };
    if (how === "houses" && HOUSE[k]) return { html: imgTag(art(HOUSE[k])), house: true };
    if (how !== "glyphs" && PIECE[role] && shellArt(PIECE[role])) return { html: imgTag(shellArt(PIECE[role])) };
    return { html: MENU.icon(GLYPH[role] || "star") };
  }

  var box = null;
  var doors = [];                        // { role, spec, node, word, badge, timer }
  var playBtn = null;
  var labelsOn = true;

  /* WHICH DOORS THIS GAME HAS. A door the shell cannot open is not drawn. */
  function doorList() {
    var arc = [], own = [], modes = (WEB.modes || []).slice(1), i;
    var AR = window.__ARMY__, CX = window.__CODEX__, DL = window.__DAILY__;
    if (CZ.metaed()) arc.push("shop", "album");
    if (CZ.levelled()) arc.push("map");
    arc.push("ranking");
    if (CZ.metaed() && DL && DL.active()) arc.push("daily");
    if (CX && CX.active()) own.push({ role: "cards" });
    if (AR && AR.active()) {
      var five = ["deck", "infirmary", "prison", "recruit", "defense"];
      for (i = 0; i < five.length; i++) own.push({ role: five[i] });
    }
    for (i = 0; i < modes.length; i++) own.push({ role: "mode", mode: modes[i] });
    return { arc: arc, own: own };
  }

  function addDoor(parent, spec, style) {
    var pic = picture(spec);
    var b = CZ.button({ kind: "sq", role: spec.role, pic: pic.html, house: pic.house, label: "", badge: true });
    if (spec.mode) b.node.setAttribute("data-mode", spec.mode);
    if (style) b.node.style.cssText += style;
    b.node.addEventListener("click", DOORS.open(spec.role, spec));
    /* the daily gift says WHEN the next one opens, once today's is taken */
    var timer = null;
    if (spec.role === "daily") {
      timer = el("span", "czb-timer");
      timer.hidden = true;
      b.node.querySelector(".czb-face").appendChild(timer);
    }
    parent.appendChild(b.node);
    doors.push({ role: spec.role, spec: spec, node: b.node, word: b.word, badge: b.badge, timer: timer });
  }

  function rail(side, list) {
    var r = el("div", "cz-rail " + side + (list.length > 4 ? " tight" : ""));
    for (var i = 0; i < list.length; i++) addDoor(r, list[i]);
    return r;
  }

  function build() {
    CZ.resetSeq();
    var k = opt(S, "size", 1);
    box = el("div", "cz-view cz-lay-dock"); box.id = "cz-menu";
    box.style.setProperty("--cz-veil", String(opt(S, "veil", 0.5)));
    box.style.setProperty("--cz-k", String(k));
    if (!opt(S, "badges", true)) box.classList.add("cz-nobadge");

    box.appendChild(CZ.sceneNode(opt(S, "bg", "home")));
    box.appendChild(el("div", "cz-dockbg"));

    var D = doorList();
    /* Two rails, evened out so neither runs down into the arc. */
    if (D.own.length) {
      var left = [], right = D.own.slice();
      while (right.length > left.length + 1) left.push(right.pop());
      if (left.length) box.appendChild(rail("l", left));
      box.appendChild(rail("r", right));
      box.classList.add("cz-railed");
    }

    var col = el("div", "cz-col");
    if (opt(S, "logo", true) && art("title")) col.appendChild(el("div", "cz-logo", imgTag(art("title"))));
    var ch = el("div", "cz-char");
    if (opt(S, "hero", true) && art("characterHappy")) ch.innerHTML = imgTag(art("characterHappy"));
    col.appendChild(ch);
    box.appendChild(col);

    /* THE ARC: the doors on a circle around Play's centre, from 166° to 14°,
       measured up from the anchor menu.css pins to the bottom edge. */
    var arc = el("div", "cz-arc"), n = D.arc.length, R0 = 262;
    for (var i = 0; i < n; i++) {
      var deg = n > 1 ? 166 - i * (152 / (n - 1)) : 90, a = deg * Math.PI / 180;
      var x = 360 + R0 * Math.cos(a), y = -(R0 * Math.sin(a)) - 52 * k;
      addDoor(arc, { role: D.arc[i] }, "left:" + Math.round(x - 74) + "px;top:" + Math.round(y) + "px;");
    }
    box.appendChild(arc);

    playBtn = CZ.playButton({ role: "play" });
    playBtn.node.addEventListener("click", DOORS.open("play"));
    box.appendChild(playBtn.node);

    setLabels(labelsOn);
    $("frame").appendChild(box);
    /* the toy behind the buttons (toy.js): useless, and fed by the album */
    if (CZ.toy) CZ.toy.mount(box);
  }

  function relabel() {
    if (!box) return;
    for (var i = 0; i < doors.length; i++) {
      CZ.setWord(doors[i].node, doors[i].word, DOORS.label(doors[i].role, doors[i].spec) || "");
    }
    /* PLAY WEARS ITS LEVEL: the highest the board has opened, which is the
       round its tap starts (`__DOORS__.open("play")`). */
    var under = opt(S, "sub", true) && CZ.levelled() ? LV.text("level") + " " + LV.topOpen() : "";
    playBtn.set(DOORS.label("play"), under);
  }

  /* THE ALBUM'S BADGE IS READ ONCE. It counts the tickets that pull the
     machine, and a player who opened the album and chose not to spend them
     has been told: the badge stays off until the count climbs past what it
     read when they last walked in. Spending lowers that mark with the count,
     so the next ticket earned lights it again. */
  var SEEN_KEY = "czAlbumSeen:" + (CZ.CONFIG.slug || "game");
  function seenGet() { var v = null; try { v = W.Store.get(SEEN_KEY, null); } catch (e) {} return typeof v === "number" ? v : null; }
  function seenSet(v) { try { W.Store.set(SEEN_KEY, v); } catch (e) {} }
  function albumCount(n) {
    var seen = seenGet();
    if (seen == null) return n;
    if (n < seen) { seenSet(n); return 0; }
    return n > seen ? n : 0;
  }

  function refresh() {
    if (!box) return;
    for (var i = 0; i < doors.length; i++) {
      var d = doors[i], n = DOORS.waiting(d.role);
      if (d.role === "album") n = albumCount(n);
      if (d.badge) { d.badge.hidden = !n; CZ.count(d.badge, n > 99 ? "99+" : String(n)); }
    }
    tick();
  }

  /* THE NEXT GIFT, COUNTED DOWN: the time to the shell's next midnight (the
     daily road's day is the local calendar, off the clock the DEV view
     moves), on the daily door while today's gift is already taken. At zero
     the door is refreshed and its badge says the new one is there. */
  var DL = window.__DAILY__;
  function pad(v) { return (v < 10 ? "0" : "") + v; }
  function tick() {
    for (var i = 0; i < doors.length; i++) {
      var d = doors[i];
      if (!d.timer) continue;
      var due = !!(DL && DL.active() && !DL.pending());
      d.timer.hidden = !due;
      d.node.classList.toggle("has-timer", due);   // its word steps down (menu.css)
      if (!due) continue;
      var now = new Date(W.Dev ? W.Dev.now() : Date.now());
      var next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      var s = Math.max(0, Math.ceil((next - now) / 1000));
      var txt = pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
      if (d.timer.textContent !== txt) d.timer.textContent = txt;
      if (s <= 1) setTimeout(refresh, 1200);
    }
  }
  setInterval(function () { if (box && VW.isOpen("village")) tick(); }, 1000);

  /* The player's own switch (OPTIONS, the names under the doors). */
  function setLabels(on) {
    labelsOn = !!on;
    if (box) box.classList.toggle("cz-nolab", !labelsOn);
  }

  /* WHAT THE LAST ROUNDS' XP OWES THE PLAYER (meta.js, `arrive`: the bar
     runs, then the LEVEL UP card and its ticket), once the band is up — and
     only while the home is the screen ON TOP. The end screen's map lands on
     the home and opens over it in the same tick: read under the map, the
     card opened over the board's first fly-over. It waits for the home
     instead, and the room put away over it says so (`onChange` below). */
  function arrive() {
    if (!CZ.metaed()) return;
    setTimeout(function () { if (VW.top() === "village") MT.arrive(); }, 0);
  }

  CZ.onMount(function () {
    if (MENU.setting) setLabels(MENU.setting("labels"));

    VW.define("village", {
      build: build,
      node: function () { return box; },
      show: function () {
        refresh(); relabel(); CZ.enter(box);
        if (CZ.toy) CZ.toy.show();
        /* what the last rounds' xp owes the player, once the band is up
           (the village does the same, for the same reason) */
        arrive();
      },
      hud: true
    });
    VW.base("village");
    /* the options are the top bar's gear: the corner carries nothing here */
    VW.cornerOnView("village", []);

    if (CZ.metaed()) MT.onChange(refresh);
    VW.onChange(function () {
      /* a room put away over the home: the home is what the player is
         looking at again, and what the xp owes is read there */
      if (VW.top() === "village") arrive();
      /* the album opened: what its badge counted has been seen */
      if (VW.top() === "sticker" && CZ.metaed()) { seenSet(DOORS.waiting("album")); refresh(); }
      if (box) relabel();
    });
  });

  /* THE HANDLE EVERY FRONT'S HOME PUBLISHES (docs/FRONTS.md): is there a
     place to live on, what is its ground (the shell's sheets stand on it —
     view.js, `ground`), open it. Published at load: menu.js reads it before
     the first open, to decide what PLAY is. */
  window.__VILLAGE__ = {
    active: function () { return true; },
    /* THE HOME'S OWN SCENE, not the painted hub's: a sheet rises over the
       screen the player is standing on, and here that is the picture
       `menu.bg` names (the desk scene on triverse). Handing over the
       village's ground showed another place under every room. `cover`, as
       .cz-scene lays it (kit.css), so the two are the same picture to the
       pixel — a stretch would squash a landscape scene. */
    ground: function () { return CZ.sceneOf(opt(S, "bg", "home")); },
    groundFit: "cover",
    open: function () { VW.go("village"); },
    isOpen: function () { return VW.isOpen("village"); },
    refresh: refresh,
    relabel: relabel,
    setLabels: setLabels
  };
})();
