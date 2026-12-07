/*
  front-casual — the TOP BAR.

  The wallet band is the shell's (packages/webshell/meta.js): one row of
  chips that every reward flies into, that the end screen is paid through and
  that leads to the ranking, the shop and the collection. A second bar would
  be a second set of targets to keep in step with the first, so this front
  builds none: topbar.css RE-DRESSES that row as the lab's D · Glass
  (lab/mobile-navbar.html) — fixed glass buttons across the line — and this
  file adds what the row has no node for.

    the xp             copied from the shell's level bar into `--cz-xp` on
                       the row, which is how far the level medal's rim is gold
    the "+"            on the coins and on the tickets, the short way to the
                       shop a mobile player looks for — on every screen, the
                       shop included, as on the home
    the ticket pill    its own node, before the collection's chip: the count
                       of what pulls the machine, ordinary and super tickets
                       together under the two pieces stacked; a tap on it is
                       the album. The collection's chip stays the shell's — the
                       album's count — because it is where a ticket and a
                       sticker LAND
    the gear           the options, at the end of the row — and the notice
                       log's door: the shell's "!" is not on this line, so the
                       notices not read yet are counted on the gear, and while
                       that count stands a tap opens the log instead
    two option rows    the log (always reachable, read or not) and, on a
                       local machine, the DEV view, whose pill is not on this
                       line either
    the house          never on this line, so the line is the same on every
                       screen: over a room it is the last button of the
                       sheet's own bar, bottom right (`foot`)
    the pages' hints   on that same bar: a dot on a page never opened, and
                       one hop of the other pages as the room opens (`dots`,
                       `hop`)

  The look is `web.casual.bar` of the manifest:
    { "style": "glass", "size": 0.84, "plus": true, "items": ["lv", "coin",
      "ticket", "sticker", "gear"] }
  `size` scales the buttons' height (76 × size design px, `--czu`); `plus`
  and the `ticket` and `gear` items are honoured here. The level, the coins
  and the stickers are the shell's nodes and every flight is aimed at them,
  so they are always there; `glass` is the one style built.

  It also says which view is on top (`data-cz-top` on #frame), lifts the
  level's NUMBER out of the shell's "LV 7", and keeps the
  header of every view clear of a bar taller than the shell's (`band`).

  Nothing here counts anything: the figures are the meta layer's, read back.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ) return;

  var VW = CZ.VW, MT = CZ.MT, MENU = CZ.MENU, DOORS = CZ.DOORS, $ = CZ.$, el = CZ.el;
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" ' +
             'stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  var BAR = CZ.SPEC.bar || {};
  var SIZE = typeof BAR.size === "number" && BAR.size > 0 ? BAR.size : 1;
  var WITH_PLUS = BAR.plus !== false;
  function has(item) { return !BAR.items || BAR.items.indexOf(item) >= 0; }

  /* a button's height at size 1 (topbar.css), and the chip height the
     shell's own band clearance is drawn for (view.js, CHIP_H) */
  var BAR_H = 76, CHIP_H = 48;
  /* the smallest a figure is set at, in design px: a bold figure's floor */
  var FIG_MIN = 18;

  var dressed = false;
  var counts = [];                      // every ticket figure, one a row
  var tks = [];                         // the standing row's ticket pill, for its marks
  var gears = [];                       // the standing row's gear and its count

  /* the medal reads the number alone: "LV 7" → 7, three digits set a little
     smaller so they keep inside the face, and a level gained plays */
  function medal(lbl) {
    var last = null, box = lbl.parentNode;
    function write() {
      var n = (lbl.textContent.match(/\d+/) || [""])[0];
      if (lbl.getAttribute("data-n") === n) return;
      lbl.setAttribute("data-n", n);
      lbl.style.setProperty("--cz-lvk", n.length > 2 ? "0.78" : "1");
      if (last !== null && +n > +last) {
        box.classList.remove("cz-lvup"); void box.offsetWidth; box.classList.add("cz-lvup");
        setTimeout(function () { box.classList.remove("cz-lvup"); }, 700);
      }
      last = n;
    }
    write();
    if (window.MutationObserver) {
      new MutationObserver(write).observe(lbl, { childList: true, characterData: true, subtree: true });
    }
  }

  /* the medal's rim is as gold as the xp bar the shell still writes (its node
     is hidden, not gone): the width is copied into `--cz-xp`, and the
     stylesheet transitions it. A level CROSSED is the one move that goes
     backwards — the shell runs the bar to its end and starts again from
     nothing — so a drop snaps to 0 with the transition off before the new
     figure runs up. */
  function xp(row) {
    var u = row.querySelector(".mt-lv .bar u"), shown = 0;
    if (!u) return;
    function write() {
      var v = parseFloat(u.style.width) || 0;
      if (v === shown) return;
      if (v < shown) {
        row.classList.add("cz-nt"); row.style.setProperty("--cz-xp", "0");
        void row.offsetWidth; row.classList.remove("cz-nt");
      }
      shown = v;
      row.style.setProperty("--cz-xp", String(v));
    }
    write();
    if (window.MutationObserver) {
      new MutationObserver(write).observe(u, { attributes: true, attributeFilter: ["style"] });
    }
  }

  function plus(chip, go) {
    var p = el("span", "cz-plus kb", PLUS);
    p.setAttribute("aria-hidden", "true");
    if (go) p.addEventListener("click", function (e) { e.stopPropagation(); go(); });
    chip.appendChild(p);
    chip.classList.add("cz-hp");
  }

  /* a door that is not already the screen on top */
  function open(role, view) {
    var go = DOORS.open(role);
    return function () { if (VW.top() !== view) go(); };
  }

  /* the tickets' piece: the super ticket behind, the ordinary one in front,
     painted where the build carries the shell's art and stroked otherwise */
  function ticketPiece() {
    var box = el("span", "cz-tkp");
    box.setAttribute("aria-hidden", "true");
    [["ticketSuper", "cz-tks"], ["ticket", "cz-tki"]].forEach(function (p) {
      var src = CZ.shellArt(p[0]);
      if (src) { var img = el("img", p[1]); img.src = src; img.alt = ""; box.appendChild(img); }
      else box.insertAdjacentHTML("beforeend", MENU.icon(p[0], p[1]));
    });
    return box;
  }

  /* THE NOTICE LOG lives on the gear (meta.js, `__META__.log`) */
  var LOG = MT.log || null;
  function unread() { return LOG ? LOG.unseen() : 0; }

  function gearTap() {
    var go = DOORS.open("options");
    return function (e) {
      var g = e.currentTarget;
      g.classList.remove("cz-spin"); void g.offsetWidth; g.classList.add("cz-spin");
      if (unread()) LOG.open(); else go();
    };
  }

  /* THE LOG LEADS ON TO THE OPTIONS. While something is unread the gear opens
     the log, so the card the player wanted is one tap further: a button at
     the foot of the log puts it away and opens the options. Not over a round,
     where the log is the star pill's "!" and the options are the foot bar's. */
  function logFoot() {
    if (CZ.W.state() === "playing") return null;
    var b = el("button", "btn btn-sm btn-plate cz-logfoot",
      MENU.icon("gear") + "<span></span>");
    b.type = "button";
    b.querySelector("span").textContent = DOORS.label("options");
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var MD = window.__MODAL__;
      if (MD && MD.closeTop) MD.closeTop();
      setTimeout(DOORS.open("options"), 0);
    });
    return b;
  }
  if (LOG && LOG.foot) LOG.foot(logFoot);

  function paintGears() {
    var n = unread(), s = n > 9 ? "9+" : String(n);
    for (var i = 0; i < gears.length; i++) {
      var g = gears[i];
      g.badge.hidden = !n;
      CZ.count(g.badge, s);
      g.btn.setAttribute("aria-label", n ? CZ.t("notices") + " (" + n + ")" : DOORS.label("options"));
    }
  }

  function dressRow(row) {
    var standing = row.classList.contains("full");
    var lbl = row.querySelector(".mt-lv .lbl");
    if (lbl) medal(lbl);
    xp(row);

    /* THE COINS: the chip is already the door to the shop, so its "+" is a
       mark on that door and takes no tap of its own. */
    var coins = row.querySelector(".mt-chip.coins");
    if (coins && WITH_PLUS && coins.classList.contains("door")) plus(coins, null);

    /* THE TICKETS, in a pill of this front's own, in front of the collection's
       chip. The "+" is the shop, where one is bought, and the pill is the
       album, where one is spent. The end screen's row is a target and not a
       menu: its pill is a plain node with no tap. */
    var col = row.querySelector(".mt-chip.collection");
    if (col && has("ticket")) {
      var tk = el(standing ? "button" : "div", "cz-tk kb");
      tk.appendChild(ticketPiece());
      var n = el("b", "cz-tkn");
      tk.appendChild(n);
      counts.push(n);
      if (standing) {
        tk.type = "button";
        tk.setAttribute("aria-label", DOORS.label("album"));
        tk.addEventListener("click", open("album", "sticker"));
        if (WITH_PLUS) plus(tk, open("shop", "shop"));
        tks.push(tk);
      }
      col.parentNode.insertBefore(tk, col);
    }

    /* THE GEAR, on the standing row only: the end screen's is a target for a
       flight, not a menu. */
    if (standing && has("gear")) {
      var gear = el("button", "cz-gear", MENU.bicon("gear"));
      gear.type = "button";
      gear.setAttribute("data-role", "options");
      var badge = el("span", "cz-gb");
      badge.hidden = true;
      gear.appendChild(badge);
      gear.addEventListener("click", gearTap());
      gears.push({ btn: gear, badge: badge });
      row.appendChild(gear);
    }
  }

  function dress() {
    var hud = $("web-hud");
    if (dressed || !hud || !hud.querySelector(".mt-band")) return;
    dressed = true;
    var rows = hud.querySelectorAll(".mt-band");
    for (var i = 0; i < rows.length; i++) dressRow(rows[i]);
    /* a figure gaining a digit may no longer fit its pill */
    if (window.MutationObserver) {
      new MutationObserver(refit).observe(hud, { childList: true, characterData: true, subtree: true,
                                                  attributes: true, attributeFilter: ["hidden"] });
    }
    if (LOG) LOG.onChange(paintGears);
    paintGears();
    sync();
  }

  /* THE HEADERS UNDER THE BAR. `--wh-band` is how far every view starts below
     the band, and the shell writes it for ITS chips (48 tall at rest). The
     bar is taller, so what the shell wrote is raised by the difference —
     every time the shell writes it again, which it does on every view. */
  var mine = 0, base = 0;
  function band() {
    var f = $("frame");
    if (!f) return;
    var v = parseFloat(f.style.getPropertyValue("--wh-band"));
    if (v > 0 && v !== mine) base = v;           // the shell's own figure, as last written
    if (!(v > 0)) return;                        // 0: no band on this view, nothing to clear
    mine = Math.round(base + Math.max(0, BAR_H * SIZE - CHIP_H));
    if (v !== mine) f.style.setProperty("--wh-band", mine + "px");
  }

  /* THE BUTTONS NEVER MOVE; A FIGURE TOO LONG IS SET SMALLER. Every pill has
     the width the line gives it (topbar.css), and its figure the room its
     piece and its "+" leave. A figure wider than that room is set smaller by
     exactly what it is over, never under FIG_MIN; one that fits again gets
     its own size back. The widths are layout widths, so design px already. */
  var queued = false;
  function figures() {
    queued = false;
    var hud = $("web-hud");
    if (!hud) return;
    var list = hud.querySelectorAll(".mt-chip.coins b, .mt-chip.collection b, .cz-tkn");
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      b.style.fontSize = "";
      var room = b.clientWidth, need = b.scrollWidth;
      if (!room || need <= room + 0.5) continue;
      var fs = parseFloat(getComputedStyle(b).fontSize) || 30;
      b.style.fontSize = Math.max(FIG_MIN, Math.floor(10 * fs * room / need) / 10) + "px";
    }
  }
  function refit() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(figures);
  }

  /* THE WAY HOME, AT THE FOOT OF A ROOM. The top bar carries no house, so a
     sheet's own bar (view.js, `sheet`) gets one, last, in the bottom-right
     corner the options held — they are the gear's, and topbar.css stands that
     button down. Moved to the end on every pass, since the shell appends the
     help and the options on the sheet's first arrival. A sheet whose bar
     already leads home (no map: the shell put the house in its first slot)
     gets none: one way home, never two. */
  function foot() {
    var f = $("frame");
    if (!f) return;
    var bars = f.querySelectorAll(".wv-ctls");
    for (var i = 0; i < bars.length; i++) {
      var c = bars[i];
      if (!c.czHome) {
        if (c.querySelector(".web-home")) continue;
        var b = el("button", "wv-ctl cz-home", MENU.bicon("home"));
        b.type = "button";
        b.setAttribute("data-ctl", "home");
        b.setAttribute("aria-label", MENU.text("toVillage") || "");
        b.addEventListener("click", function () { VW.home(); });
        c.czHome = b;
      }
      if (c.lastChild !== c.czHome) c.appendChild(c.czHome);
    }
  }

  /* THE PAGES OF A ROOM, HINTED (lab/view-frame.html, K · Today + hints).
     Past two pages only the pill the player is on writes its name, and the
     others are round glass buttons like the controls beside them, so nothing
     said they were pages. Two hints, and the bar itself is untouched:

       the dot   a page never opened wears the unseen dot until it is. Kept
                 per game (`czPages:<slug>` in Store), keyed by the room's id
                 and the page's key; the page a room opens on is seen at once
       the hop   as a room opens, its other pages hop once, one after the
                 other

     Read off the shell's own sheets (`box.__sheet`: `order`, `btn`), and the
     bar is watched rather than asked: a page is lit by its owner's repaint,
     which no hook of the view system announces. */
  var PAGES_KEY = "czPages:" + (CZ.CONFIG.slug || "game");
  var pagesSeen = null, dotsQueued = false, roomUp = null;

  function seenPages() {
    if (pagesSeen) return pagesSeen;
    var v = null;
    try { v = CZ.W.Store.get(PAGES_KEY, null); } catch (e) {}
    pagesSeen = v && typeof v === "object" ? v : {};
    return pagesSeen;
  }
  function rooms(fn) {
    var f = $("frame"), list = f ? f.querySelectorAll(".wv-screen") : [];
    for (var i = 0; i < list.length; i++) {
      var S = list[i].__sheet;
      if (S && S.order && S.order.length > 1) fn(S, list[i]);
    }
  }
  function dots() {
    dotsQueued = false;
    var map = seenPages(), dirty = false;
    rooms(function (S, box) {
      if (!S.czWatch && window.MutationObserver) {
        S.czWatch = new MutationObserver(queueDots);
        S.czWatch.observe(S.tabsBox, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      }
      var up = box.classList.contains("on"), id = box.id || "room";
      for (var i = 0; i < S.order.length; i++) {
        var b = S.btn[S.order[i]], key = id + ":" + S.order[i];
        if (!b) continue;
        if (up && b.classList.contains("on") && !map[key]) { map[key] = 1; dirty = true; }
        var d = b.querySelector(".cz-nd");
        if (!map[key] && !d) b.appendChild(el("i", "cz-nd"));
        else if (map[key] && d) b.removeChild(d);
      }
    });
    if (dirty) { try { CZ.W.Store.set(PAGES_KEY, map); } catch (e) {} }
  }
  function queueDots() {
    if (dotsQueued) return;
    dotsQueued = true;
    requestAnimationFrame(dots);
  }
  function hop() {
    rooms(function (S, box) {
      if (!box.classList.contains("on")) return;
      var n = 0;
      for (var i = 0; i < S.order.length; i++) {
        var b = S.btn[S.order[i]];
        if (!b) continue;
        b.classList.remove("cz-hop");
        if (b.classList.contains("on")) continue;
        void b.offsetWidth;             // restart the animation
        b.style.animationDelay = (0.75 + 0.16 * n++) + "s";
        b.classList.add("cz-hop");
      }
    });
  }

  /* what pulls the machine: ordinary and super tickets together, the number
     the album's own door counts (packages/webshell/doors.js) */
  function sync() {
    var f = $("frame"), top = VW.top() || "";
    if (f) f.setAttribute("data-cz-top", top);
    foot();
    requestAnimationFrame(foot);
    /* a room arriving shows its pages once; the dots follow every change */
    if (top !== roomUp) { roomUp = top; requestAnimationFrame(hop); }
    queueDots();
    if (!dressed) return;
    /* the pill is the album, and goes quiet on it like the collection's chip.
       Its own mark and not the shell's `inert`, which is the shell's to say of
       its chips. Its "+" stays up on every screen, the shop included, where
       its tap changes nothing (`open`): the bar is the same line everywhere. */
    for (var t = 0; t < tks.length; t++) tks[t].classList.toggle("cz-here", top === "sticker");
    var n = CZ.metaed() ? MT.tickets() + MT.supers() : 0;
    /* less what the home's toy has let out of the chip: a ticket in the air
       is not in the wallet, and it is back in the count when it lands (toy.js) */
    if (CZ.toyOut) n = Math.max(0, n - CZ.toyOut("ticket"));
    for (var i = 0; i < counts.length; i++) {
      var s = n > 999 ? "999+" : String(n);
      if (counts[i].textContent !== s) counts[i].textContent = s;
    }
    refit();
  }

  /* TWO ROWS OF THE OPTIONS CARD (menu.js, `optionRows`): what this bar took
     off the line is still one tap from the gear. The log, read or not, since
     the gear only opens it while something is unread; and DEV, on a local
     machine, where the shell's pill would have stood first in the row. */
  function optionRows(box, row) {
    var MD = window.__MODAL__;
    function leave(then) {
      return function () {
        if (MD && MD.closeTop) MD.closeTop();
        setTimeout(then, 0);
      };
    }
    function go(label, n) {
      var b = el("button", "btn btn-sm btn-plate cz-orow", MENU.bicon("next"));
      b.type = "button";
      b.setAttribute("aria-label", label);
      if (n) { var g = el("span", "cz-gb", n > 9 ? "9+" : String(n)); b.appendChild(g); }
      return b;
    }
    if (LOG && LOG.count()) {
      var lb = go(CZ.t("notices"), unread());
      lb.addEventListener("click", leave(LOG.open));
      row(box, "list", CZ.t("notices"), lb);
    }
    var D = CZ.W.Dev;
    if (D && D.local && location.hostname !== "") {
      var h = Math.round(D.offset / 3600000);
      var db = go("Dev", 0);
      db.addEventListener("click", leave(function () { VW.go("dev"); }));
      row(box, "clock", "Dev" + (h ? " +" + h + "h" : ""), db);
    }
  }

  CZ.onMount(function () {
    if (!CZ.metaed()) return;           // no wallet, no band, nothing to dress
    var f = $("frame");
    if (f) {
      f.style.setProperty("--czu", String(SIZE));
      if (window.MutationObserver) {
        new MutationObserver(band).observe(f, { attributes: true, attributeFilter: ["style"] });
      }
    }
    if (MENU.optionRows) MENU.optionRows(optionRows);
    /* On a painted hub kept as the home, the options are this bar's gear
       like everywhere else on this front: the corner control the village
       raises where no house is their door would be a second way in. */
    if (!CZ.ownHome) VW.cornerOnView("village", []);
    /* THE BAND IS BUILT ON ITS FIRST USE (view.js, syncHud). Asking for the
       transient one and letting it go again is that first use, with nothing
       shown: the row then exists before the first view opens, so the scale
       the shell fits it at is measured with the gear already in it. */
    VW.hudShow(); VW.hudHide();
    dress();
    band();
    VW.onChange(function () { dress(); sync(); });
    MT.onChange(sync);
    CZ.W.onState(function () { dress(); sync(); keep(); });
    /* THE BAR STAYS UP OVER THE SCORE. The shell raises its transient row
       only while a reward is being paid into it and takes it down after
       (meta.js); a mobile player reads what they own over the score for as
       long as the score is up, so every time the shell lowers it on the end
       screen it is raised again — and topbar.css lifts the veil the shell
       keeps on a chip nothing is flying into. */
    var hud = $("web-hud");
    if (hud && window.MutationObserver) {
      new MutationObserver(keep).observe(hud, { attributes: true, attributeFilter: ["hidden"] });
    }
  });

  /* the toy asks for a recount when a ticket leaves its chip or comes home */
  CZ.topSync = sync;

  function keep() {
    var hud = $("web-hud");
    if (hud && hud.hidden && CZ.W.state() === "end") VW.hudShow();
  }
})();
