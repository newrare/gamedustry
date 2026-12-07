/*
  front-casual — the STAGES: the bands of the climb as cards, the one in hand
  open on its levels (lab/mobile-stages.html, C · World cards).

  IT IS A SKIN OF THE SHELL'S MAP (packages/webshell/levels.js, `skin`). The
  climb — the graph, the save, the objectives, what is open — stays that
  file's: this one publishes `window.__FRONT__.map` (`build`, `node`, `show`),
  reads a level through `__LEVELS__.info(n)` and starts it through
  `__LEVELS__.play(n)`. The view is still "map" to the rest of the shell.

  What it draws:

    the header    the way home, where the player is, and the board's STARS —
                  this screen's own count, which the top bar does not carry
    card 0        "How to play", before the first band: the lesson the forking
                  map keeps under level 1
    a band        a card with its stars and the gift passing it pays. A tap
                  OPENS it on its levels and shuts the one that was open; a
                  tap on the open one shuts it. A band whose every star is
                  earned turns gold and shines.
    the endless   the last card, behind a perfect board
    Play          pinned under the thumb, wearing the level it starts

  A FORK IS NOT DRAWN AS A ROAD: both of its levels are simply open, and a
  gated one says the stars it asks for on its card.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ || !CZ.levelled()) return;
  /* a game whose levels are a BOARD of roads draws them in board.js */
  if ((CZ.SPEC.stages || {}).layout === "board") return;

  var VW = CZ.VW, MENU = CZ.MENU, MODAL = CZ.MODAL, LV = CZ.LV;
  var el = CZ.el, opt = CZ.opt, up = CZ.up, t = CZ.t, shellArt = CZ.shellArt, imgTag = CZ.imgTag, $ = CZ.$;
  var S = CZ.SPEC.stages || {};
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" ' +
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  var box = null, scroll = null, list = null, title = null, sub = null, pill = null, foot = null;
  var openBand = -1;                     // the band whose card is open, -1 for none

  /* the level to play: the endless star on a finished board */
  function topLevel() { return LV.perfect() ? LV.bonus() : LV.topOpen(); }

  function build() {
    box = el("div", "cz-view"); box.id = "cz-map";
    box.style.setProperty("--cz-veil", String(opt(S, "veil", 0.55)));
    box.style.setProperty("--cz-k", String(opt(S, "size", 1)));
    if (!opt(S, "stars", true)) box.classList.add("cz-nostars");
    if (!opt(S, "sticky", true)) box.classList.add("cz-nofoot");
    box.appendChild(CZ.sceneNode(opt(S, "bg", "home")));

    scroll = el("div", "cz-scroll");
    list = el("div", "cz-list");
    scroll.appendChild(list);
    box.appendChild(scroll);
    list.addEventListener("click", onTap);
    /* a card is a `div` that acts as a button: ENTER and SPACE are its tap */
    list.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute("role") === "button") {
        e.preventDefault(); e.stopPropagation(); e.target.click();
      }
    });

    box.appendChild(el("div", "cz-topfade"));
    var head = el("div", "cz-head");
    var home = CZ.button({ kind: "ico", role: "home", pic: MENU.bicon("home") });
    home.node.addEventListener("click", function () { VW.home(); });
    head.appendChild(home.node);
    box.__home = home.node;
    var h1 = el("h1");
    sub = el("small"); title = document.createTextNode("");
    h1.appendChild(sub); h1.appendChild(title);
    head.appendChild(h1);
    /* THE BOARD'S STARS: counted here and nowhere else on this front. */
    pill = el("span", "cz-pill");
    head.appendChild(pill);
    box.appendChild(head);

    if (opt(S, "sticky", true)) {
      foot = CZ.playButton({ role: "play" });
      foot.node.addEventListener("click", function () { LV.play(topLevel()); });
      var f = el("div", "cz-foot");
      f.appendChild(foot.node);
      box.appendChild(f);
    }
    $("frame").appendChild(box);
  }

  /* ── one level, as a button ───────────────────────────────────────────── */

  function nodeHTML(f, cur, j) {
    var cls = "czb czb-node" + (opt(S, "shape", "round") === "round" ? " round" : "") +
              (cur ? " is-play cur" : f.open ? " done" : " is-lock");
    var c = CZ.BAND_C[Math.min(4, f.band)];
    var face = f.open ? '<span class="cz-n">' + f.n + "</span>"
      : '<span class="czb-ic">' + MENU.icon("lock") + '</span><span class="cz-n">' + f.n + "</span>";
    return '<button type="button" class="' + cls + '" data-lv="' + f.n + '" aria-label="' + LV.text("level") + " " + f.n +
      '" style="--r1:' + c[0] + ";--r2:" + c[1] + ";--j:" + j + '"><span class="czb-face">' + face +
      (cur ? '<span class="czb-glint"></span>' : "") + "</span>" + (f.stars > 0 ? CZ.stars3(f.stars) : "") + "</button>";
  }

  /* ── the list ─────────────────────────────────────────────────────────── */

  function paint() {
    var bands = CZ.bandsOf(), top = topLevel(), h = "", passed = (LV.bands() || {}).bands || [];
    var board = LV.board();

    /* LEVEL 0 — how to play. It starts no round and earns no star: it opens
       the shell's own Help card, and wears a dashed rim until it has been. */
    if (opt(S, "zero", true)) {
      var seen = board && board.tuto;
      h += '<div class="cz-wc zero' + (seen ? " seen" : "") + '" data-zero="1" role="button" tabindex="0">' +
        '<div class="hd"><span class="art">?</span>' +
        '<span class="tx"><small>' + up(LV.text("level") + " 0 · " + LV.text("tutoBand")) + "</small>" +
        "<b>" + up(LV.text("tutoPlay")) + "</b>" +
        "<p>" + LV.text(seen ? "tutoNoteSeen" : "tutoGoal") + "</p></span>" +
        '<span class="rt">' + MENU.icon("chevronRight") + "</span></div></div>";
    }

    for (var i = 0; i < bands.length; i++) {
      var b = bands[i], c = CZ.BAND_C[Math.min(4, b.i)];
      var gold = b.stars >= b.max;
      var st = !b.open ? "lock" : b.cleared === b.levels.length ? "done" : "cur";
      var lo = b.levels[0].n, hi = b.levels[b.levels.length - 1].n, lv = "";
      for (var j = 0; j < b.levels.length; j++) lv += nodeHTML(b.levels[j], b.levels[j].n === top, j);
      /* THE GIFT AT THE END OF A BAND is the sticker the map pays for
         passing it (meta.js, the milestones): shut until then. */
      var gift = "";
      if (opt(S, "gifts", true) && CZ.metaed()) {
        var src = shellArt(passed[b.i] && passed[b.i].passed ? "giftOpen01" : "giftClose01");
        if (src) gift = '<span class="rt">' + imgTag(src) + "</span>";
      }
      var name = up(b.name);
      h += '<div class="cz-wc ' + st + (gold ? " gold" : "") + (i === openBand ? " open" : "") + '" data-band="' + i +
        '" role="button" tabindex="0" aria-expanded="' + (i === openBand) + '" style="--r1:' + c[0] + ";--r2:" + c[1] + '">' +
        /* A BAND FILLED WITH STARS SHINES: two bands of light across the
           card, three glints on its number (stages.css) */
        (gold ? '<span class="cz-shine"></span>' : "") +
        '<div class="hd"><span class="art">' + (st === "lock" ? MENU.icon("lock") : gold ? MENU.icon("star") : st === "done" ? MENU.icon("check") : (i + 1)) +
        (gold ? '<i class="cz-twk a"></i><i class="cz-twk b"></i><i class="cz-twk c"></i>' : "") + "</span>" +
        '<span class="tx"><small>' + up(t("world") + " " + (i + 1)) + " · " + lo + "–" + hi + "</small>" +
        "<b" + (name.length > 15 ? ' class="long"' : "") + ">" + name + "</b>" +
        '<span class="cz-prog"><span class="bar"><s style="width:' + Math.round(b.stars / b.max * 100) + '%"></s></span><span>' +
        b.stars + "/" + b.max + "</span></span></span>" + gift + "</div>" +
        '<div class="fold"><div><div class="lv6">' + lv + "</div></div></div>" +
        '<span class="cz-chev">' + CHEV + "</span></div>";
    }

    /* THE ENDLESS RUN, behind a perfect board. */
    var perfect = LV.perfect();
    h += '<div class="cz-wc ' + (perfect ? "cur gold" : "lock") + '" data-lv="' + LV.bonus() + '" role="button" tabindex="0" style="--r1:' +
      CZ.GOLD_C[0] + ";--r2:" + CZ.GOLD_C[1] + '">' + (perfect ? '<span class="cz-shine"></span>' : "") +
      '<div class="hd"><span class="art">' + MENU.icon(perfect ? "star" : "lock") + "</span>" +
      '<span class="tx"><small>' + LV.total() + "/" + LV.max() + "</small><b>" + up(LV.text("endless")) + "</b></span>" +
      (shellArt("trophy") ? '<span class="rt">' + imgTag(shellArt("trophy")) + "</span>" : "") + "</div></div>";
    list.innerHTML = h;
    words(bands, top);
  }

  /* the header and the foot: what does not scroll */
  function words(bands, top) {
    var at = openBand >= 0 ? openBand : CZ.bandIndexOf(bands, Math.min(top, LV.count()));
    var cur = bands[Math.min(at, bands.length - 1)];
    sub.textContent = up(t("world") + " " + (Math.min(at, bands.length - 1) + 1) + " · " + cur.name);
    title.nodeValue = up(t("stages"));
    box.__home.setAttribute("aria-label", LV.text("home"));
    var star = shellArt("star");
    pill.innerHTML = (star ? imgTag(star) : MENU.icon("star")) + "<span>" + LV.total() + "/" + LV.max() + "</span>";
    if (foot) foot.set(MENU.text("play"), LV.perfect() ? LV.text("endless") : LV.text("level") + " " + top);
  }

  function show() {
    var bands = CZ.bandsOf(), at = LV.landing();
    /* the band of where the map would land: level 0 is the first one's */
    openBand = at >= LV.bonus() ? bands.length - 1 : CZ.bandIndexOf(bands, Math.max(1, at));
    paint();
    var card = list.querySelector(".cz-wc.open");
    scroll.scrollTop = card ? Math.max(0, card.offsetTop - 330) : 0;
    CZ.enter(box);
  }

  /* ── opening and shutting a band ──────────────────────────────────────── */

  /* The cards are not repainted: the fold is a height that animates, the
     levels land one after the other, the chevron turns (stages.css). ONE band
     is open at a time, so opening one shuts the other on the same beat. */
  function toggle(i) {
    var cards = list.querySelectorAll(".cz-wc[data-band]"), opening = openBand !== i, hit = null;
    for (var k = 0; k < cards.length; k++) {
      var n = +cards[k].getAttribute("data-band"), on = opening && n === i;
      cards[k].classList.toggle("open", on);
      cards[k].setAttribute("aria-expanded", String(on));
      if (n === i) hit = cards[k];
    }
    openBand = opening ? i : -1;
    if (hit) {
      /* `cz-pop`, never `pop`: that one is the motor's callout layer's class,
         and it carries a transform of its own */
      hit.classList.remove("cz-pop"); void hit.offsetWidth; hit.classList.add("cz-pop");
      /* once the fold has run, the card that opened is brought whole into
         the band between the header and Play */
      if (opening) setTimeout(function () { reveal(hit); }, 440);
    }
    words(CZ.bandsOf(), topLevel());
    CZ.W.Sound.ui("tap", 0.5);
  }

  function reveal(card) {
    if (!card.classList.contains("open")) return;
    var top = card.offsetTop - 330, bottom = card.offsetTop + card.offsetHeight - (scroll.clientHeight - 290);
    var to = scroll.scrollTop;
    if (to > top) to = top; else if (to < bottom) to = Math.min(top, bottom);
    to = Math.max(0, to);
    if (Math.abs(to - scroll.scrollTop) < 4) return;
    if (scroll.scrollTo) scroll.scrollTo({ top: to, behavior: "smooth" }); else scroll.scrollTop = to;
  }

  function onTap(e) {
    var at = e.target.closest ? e.target : null;
    if (!at) return;
    var lv = at.closest("[data-lv]");
    if (lv) { openLevel(+lv.getAttribute("data-lv")); return; }
    if (at.closest("[data-zero]")) { LV.help(); return; }
    var band = at.closest("[data-band]");
    if (band) toggle(+band.getAttribute("data-band"));
  }

  /* ── a level's card ───────────────────────────────────────────────────── */

  /* The shell's own card, with what this level asks for, what it was cleared
     with and the way in. A shut level says why. */
  function openLevel(n) {
    var f = LV.info(n);
    if (!f) return;
    var bands = CZ.bandsOf();
    MODAL.open({
      eyebrow: f.bonus ? LV.total() + "/" + LV.max() : t("world") + " " + (CZ.bandIndexOf(bands, n) + 1) + " · " + f.bandName,
      title: f.bonus ? LV.text("endless") : LV.text("level") + " " + n,
      fill: function (body, close) {
        var card = el("div", "cz-lv");
        if (!f.open) {
          card.appendChild(el("div", "pic", MENU.icon("lock")));
          var why = f.bonus ? LV.text("endlessGoal")
            : f.gate ? LV.text("roadWants").replace("{n}", f.gate).replace("{have}", LV.total())
                         .replace("{short}", Math.max(0, f.gate - LV.total()))
            : t("lockedTx");
          card.appendChild(el("p", "", why));
        } else {
          if (!f.bonus) card.insertAdjacentHTML("beforeend", CZ.stars3(f.stars));
          card.appendChild(el("p", "", f.goal));
          if (!f.bonus && f.diff != null) card.insertAdjacentHTML("beforeend", CZ.flames(f.diff));
          if (f.played && f.best) {
            card.appendChild(el("div", "best", up(LV.text("best")) + " <b>" + CZ.num(f.best) + "</b>"));
          }
          var go = CZ.button({ kind: "pill", cls: "is-play", role: "play", pic: MENU.bicon("play"),
                               label: f.played ? LV.text("replay") : MENU.text("play"), inside: true });
          go.node.addEventListener("click", function () { close(); LV.play(n); });
          card.appendChild(go.node);
        }
        body.appendChild(card);
      }
    });
  }

  /* THE SKIN, published at load: levels.js resolves it on the map's first
     open, and nothing in it runs before then. A change of language repaints
     through `show` (levels.js, setLang), as does a save erased. */
  window.__FRONT__.map = { build: build, node: function () { return box; }, show: show };
})();
