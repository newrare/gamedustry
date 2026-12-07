/*
  front-casual — the END SCREEN: a ribbon, the character, a card under the
  stars, one big way on (lab/mobile-end-screen.html, A · Ribbon card).

  THE SCREEN IS THE MOTOR'S, RE-DRESSED. Its nodes — the title, the stars,
  the score, the rows — and the meta layer's — the coins line, the gift
  boxes — keep their order of arrival, so every beat of the reveal lands as
  it always did (packages/shell/shell.js, EndScreen; packages/webshell/
  meta.js). end.css moves them with `order` and nothing else. What this file
  adds are nodes of its OWN, which nothing in the shell writes to:

    the ground   the painting under one veil, rays behind a win
    #cz-card     ONE panel behind the figures, measured off them. The motor
                 pops, scales and fades each figure on its beat; a card made
                 of their own backgrounds would animate in pieces.
    the record   a tag (one of five shapes, in one of five places around the
                 score NUMBER), when the level's best fell
    the confetti falling over a three-star round, once the stars land
    #cz-meter    the band's stars, and how far it is from full
    #cz-endacts  the way out: three small glass buttons and ONE big one

  THE WAY OUT IS STILL THE SHELL'S. The motor's two buttons and the shell's
  two are the ones that act, the ones the reveal lights and the SPACE key
  replays; this row draws them and CLICKS them.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ) return;

  var W = CZ.W, MENU = CZ.MENU, LV = CZ.LV;
  var el = CZ.el, opt = CZ.opt, up = CZ.up, t = CZ.t, $ = CZ.$;
  var S = CZ.SPEC.end || {};

  var screen = null, card = null, acts = null, small = {}, big = null, meter = null, rec = null, conf = null;
  var bestBefore = 0, wasRecord = false, cardTop = 0, cardH = 0;

  /* the title a round wears: "mobile" (Level complete), "shell" (the shell's
     own word, kept) or "none" (no ribbon at all, a loss included: the red
     ground already says the objective was missed); the record
     tag's shape and place, as the lab page names them */
  var TITLES = opt(S, "titles", "mobile");
  /* the levels are a board of roads (board.js): the way on is the map */
  var BOARD = (CZ.SPEC.stages || {}).layout === "board";
  var SHAPES = ["tag", "chip", "ribbon", "stamp", "burst"], PLACES = ["corner", "label", "side", "left", "top"];
  var SHAPE = SHAPES.indexOf(opt(S, "recShape", "tag")) < 0 ? "tag" : opt(S, "recShape", "tag");
  var PLACE = PLACES.indexOf(opt(S, "recPlace", "corner")) < 0 ? "corner" : opt(S, "recPlace", "corner");
  var ROUND_SHAPE = SHAPE === "stamp" || SHAPE === "burst";

  /* placed inline: the motor gives every child of this screen a place in the
     column, by a selector no class of ours outweighs (motor.css) */
  function layer(cls, z) {
    var n = el("div", cls);
    n.style.position = "absolute"; n.style.zIndex = String(z); n.style.pointerEvents = "none";
    return n;
  }

  function build() {
    screen = $("screen-end");
    if (!screen) return;
    screen.classList.add("cz-end");
    if (opt(S, "arch", true)) screen.classList.add("cz-arch");
    if (!opt(S, "rows", true)) screen.classList.add("cz-norows");
    screen.style.setProperty("--cz-eveil", String(opt(S, "veil", 0.7)));

    /* THE GROUND, under the character and over the motor's own painting. */
    var first = $("eo-char") || screen.firstChild;
    var bg = layer("cz-end-bg", 0);
    bg.style.left = bg.style.top = bg.style.right = bg.style.bottom = "0";
    var src = CZ.sceneOf(opt(S, "bg", "home"));
    if (src) bg.style.backgroundImage = "url(" + src + ")";
    screen.insertBefore(bg, first);
    if (opt(S, "rays", true)) screen.insertBefore(layer("cz-rays", 0), first);

    /* THE CARD: after the character in the document and before every figure,
       at their z-index — so it stands over the character's feet and under
       everything the reveal writes. */
    card = layer("", 1); card.id = "cz-card";
    screen.insertBefore(card, $("eo-title"));
    if (opt(S, "record", true)) {
      rec = el("div", "cz-rec cz-rs-" + SHAPE + " cz-rp-" + PLACE);
      card.appendChild(rec);
    }
    /* the confetti of a three-star round: a layer of its own over the whole
       screen, filled when the third star lands */
    if (opt(S, "confetti", true)) {
      conf = layer("cz-conf", 8);
      screen.appendChild(conf);
    }

    /* a ribbon and a card leave the two display strings less room than the
       bare frame did (shell.js, Fit) */
    W.Fit.room("eo-title", 590);
    W.Fit.room("eo-score", 560);         // the width end.css gives the node: Fit reads `scrollWidth`

    if (opt(S, "meter", true) && CZ.levelled()) {
      meter = el("div"); meter.id = "cz-meter";
      screen.appendChild(meter);
    }

    /* THE WAY OUT. */
    acts = el("div"); acts.id = "cz-endacts";
    var three = [["home", "btn-install", "home"], ["map", "btn-map", "map"], ["replay", "btn-replay", "reset"]];
    for (var i = 0; i < three.length; i++) {
      /* in the top bar's glass, as every way out of this front is (kit.css) */
      var b = CZ.button({ kind: "ico", role: three[i][0], cls: "czb-glass", pic: MENU.bicon(three[i][2]) });
      proxy(b.node, three[i][1]);
      acts.appendChild(b.node);
      small[three[i][1]] = b.node;
    }
    big = CZ.playButton({ role: "next" });
    big.node.addEventListener("click", function () {
      var id = big.node.getAttribute("data-for"), to = id && $(id);
      if (to) to.click();
    });
    acts.appendChild(big.node);
    screen.appendChild(acts);

    /* WHAT THE SHELL'S BUTTONS SAY, MIRRORED. One observer over the screen: a
       button lit, hidden or re-worded, the score landed — every one of them
       is a class or an attribute, and `sync` is idempotent. */
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(screen, {
        attributes: true, subtree: true, attributeFilter: ["class", "hidden", "aria-label"]
      });
      /* a node of the column added or taken out — the meta layer's "see the
         scores again" link, which lands in the card — moves its bottom */
      new MutationObserver(fit).observe(screen, { childList: true });
    }
    /* THE CARD FOLLOWS THE FIGURES: a row more or less, the boxes taking the
       rows' place, a frame that changed height. */
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(fit);
      var ids = ["screen-end", "eo-char", "eo-stars", "eo-score", "eo-stats", "mt-gain", "mt-end", "cz-meter"];
      for (var k = 0; k < ids.length; k++) if ($(ids[k])) ro.observe($(ids[k]));
      /* the meta layer builds its two nodes on the first end screen */
      screen.__czRo = ro;
    }
    sync();
  }

  function proxy(node, id) {
    node.addEventListener("click", function () { var to = $(id); if (to) to.click(); });
  }
  function toggle(node, cls, on) { if (node.classList.contains(cls) !== !!on) node.classList.toggle(cls, !!on); }
  function hide(node, on) { if (node.hidden !== !!on) node.hidden = !!on; }

  /* ── the card, measured off the figures ───────────────────────────────── */

  /* From 108 px over the score's label — the room the stars hang into — to
     22 px under the last figure. `offsetTop` is the layout's, in design px,
     and is not moved by the kick the motor gives the screen. */
  function fit() {
    if (!card || !screen || screen.classList.contains("hidden")) return;
    var lbl = $("eo-scorelbl");
    if (!lbl) return;
    /* the lowest figure the card holds: the score, the rows, the sum, the
       link that swaps the rows back, the band's meter */
    var inside = [$("eo-score"), opt(S, "rows", true) ? $("eo-stats") : null, $("mt-gain"),
      screen.querySelector(".mt-escores"), meter];
    var bottom = 0;
    for (var i = 0; i < inside.length; i++) {
      var n = inside[i];
      if (n && n.offsetParent) bottom = Math.max(bottom, n.offsetTop + n.offsetHeight + 22);
    }
    if (!bottom) return;
    var top = lbl.offsetTop - 108;
    var t0 = Math.round(top) + "px", h0 = Math.max(0, Math.round(bottom - top)) + "px";
    cardTop = Math.round(top); cardH = Math.max(0, Math.round(bottom - top));
    if (card.style.top !== t0) card.style.top = t0;
    if (card.style.height !== h0) card.style.height = h0;
    placeRec();
  }

  /* ── the record tag, against the score's own number ───────────────────── */

  /* The box of the digits, in design px and in the layout of the screen. The
     node is 560 wide and the figure is centred in it, so the node's own box
     says nothing about where the figure is. A Range over its contents does;
     its rect carries every transform on the way up — the frame's scale, the
     screen's kick, the score's pop — so it is divided by the one ratio the
     node itself shows (rect width over layout width) and `offset*` stay the
     layout's. */
  function numberBox() {
    var sc = $("eo-score");
    if (!sc || !sc.offsetWidth || !document.createRange) return null;
    var r = sc.getBoundingClientRect(), k = r.width / sc.offsetWidth || 1;
    var rg = document.createRange();
    rg.selectNodeContents(sc);
    var g = rg.getBoundingClientRect();
    if (!g.width) return null;
    return {
      l: sc.offsetLeft + (g.left - r.left) / k, w: g.width / k,
      t: sc.offsetTop + (g.top - r.top) / k, h: g.height / k
    };
  }

  /* The five places of the lab page (lab/mobile-end-screen.html, .rp-*),
     worked out against the number and clamped inside the card — a seven-digit
     score on the left place would otherwise push the seal out of it. The
     card's own top and height are the TARGETS: the card eases there, and the
     tag rides in it. */
  function placeRec() {
    if (!rec || !card) return;
    var nb = numberBox(), lbl = $("eo-scorelbl");
    if (!nb || !lbl) return;
    var w = rec.offsetWidth, h = rec.offsetHeight, cw = card.offsetWidth;
    var l = nb.l - card.offsetLeft, r = l + nb.w, mid = nb.t + nb.h / 2 - cardTop;
    var bt = lbl.offsetTop - cardTop;                  // the top of the score's block, label included
    var x, y;
    if (PLACE === "label") { x = (l + r) / 2 - w / 2; y = bt - 10; }
    else if (PLACE === "side") { x = r + 10; y = mid - h / 2; }
    else if (PLACE === "left") { x = l - 10 - w; y = mid - h / 2; }
    else if (PLACE === "top") { x = (l + r) / 2 - w / 2; y = bt - 6 - h; }
    else if (ROUND_SHAPE) { x = r - 64; y = bt - 56; }  // a round shape sits on the corner by its middle
    else { x = r - 34; y = bt - 4; }
    x = Math.round(Math.max(10, Math.min(cw - 10 - w, x)));
    y = Math.round(Math.max(6, Math.min(Math.max(6, cardH - 6 - h), y)));
    if (rec.style.left !== x + "px") rec.style.left = x + "px";
    if (rec.style.top !== y + "px") rec.style.top = y + "px";
  }

  /* ── the confetti: 44 pieces, the lab's own recipe ────────────────────── */

  var confOn = false;
  function confetti(on) {
    if (!conf || confOn === on) return;
    confOn = on;
    if (!on) { conf.innerHTML = ""; return; }
    var C = ["#ffd43b", "#ff6b6b", "#4dabf7", "#69db7c", "#da77f2", "#ffffff"], s = 7, h = "";
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < 44; i++) {
      h += '<i style="left:' + (rnd() * 100).toFixed(1) + "%;--c:" + C[i % C.length] +
        ";--dl:" + (300 + rnd() * 2200).toFixed(0) + "ms;--du:" + (2600 + rnd() * 2200).toFixed(0) +
        "ms;--r:" + (rnd() * 900 - 450).toFixed(0) + 'deg"></i>';
    }
    conf.innerHTML = h;
  }

  function sync() {
    if (!acts) return;
    var replay = $("btn-replay"), next = $("btn-next"), map = $("btn-map"), home = $("btn-install");
    var shown = !!(replay && replay.classList.contains("show"));
    toggle(acts, "show", shown);
    /* ONE BIG BUTTON: the way on where there is one — wearing the level it
       starts — and the level again where there is not (a missed objective,
       the last level, a free round). */
    var n = CZ.levelled() && next && !next.hidden ? LV.nextLevel() : 0;
    /* ON A BOARD, THE WAY ON IS THE MAP (lab/mobile-end-screen.html): the
       level just won is what opens the roads, breaks the locks and sets off
       the secrets, and all of that plays on the board — so NEXT takes the
       player there, and the map is not offered twice */
    var toMap = !!(n && map && BOARD);
    var want = toMap ? "btn-map" : n ? "btn-next" : "btn-replay";
    var word = n ? t("next") : (CZ.levelled() ? LV.text("replay") : MENU.text("again") || "");
    /* one word and no line under it (lab .es-btns) */
    var under = "";
    var key = want + "|" + word + "|" + under;
    if (big.node.getAttribute("data-key") !== key) {
      big.node.setAttribute("data-key", key);
      big.node.setAttribute("data-for", want);
      big.icon(n ? "play" : "reset");
      big.set(word, under);
    }
    hide(small["btn-replay"], !n);
    hide(small["btn-map"], !map || toMap);
    hide(small["btn-install"], !home);
    var labels = [["btn-install", home], ["btn-map", map], ["btn-replay", replay]];
    for (var i = 0; i < labels.length; i++) {
      var lab = labels[i][1] && labels[i][1].getAttribute("aria-label");
      if (lab && small[labels[i][0]].getAttribute("aria-label") !== lab) small[labels[i][0]].setAttribute("aria-label", lab);
    }
    /* the tag lands with the score: once its figure is written (the motor adds
       `pop` when the count ends, the meta layer's split included), which is
       also when the digits stop changing width */
    var score = $("eo-score"), landed = wasRecord && !!(score && score.classList.contains("pop"));
    if (rec) {
      if (landed && !rec.classList.contains("show")) placeRec();
      toggle(rec, "show", landed);
    }
    /* only the place `label` stands where the word is */
    toggle(screen, "cz-record", !!rec && wasRecord && PLACE === "label");
    /* the third star lit is the three-star round: confetti falls from then on */
    var s3 = $("star-3");
    confetti(!!(s3 && s3.classList.contains("on")));
    if (meter) toggle(meter, "show", shown && !!meter.firstChild);
    sumFigure();
  }

  /* The figure the sum lands on, in white and bigger than the working: the
     meta layer writes "= +618" as one text node before the coin; the lab
     writes "= <b>+618</b>" (.es-coins b). Wrapped once per round — the meta
     layer rebuilds the line on the next one. */
  function sumFigure() {
    var sum = screen && screen.querySelector("#mt-gain .mt-gp.sum");
    var tx = sum && sum.firstChild;
    if (!tx || tx.nodeType !== 3) return;
    var m = /^(\s*=\s*)(\S[\s\S]*?)\s*$/.exec(tx.nodeValue);
    if (!m) return;
    var b = document.createElement("b");
    b.textContent = m[2];
    sum.insertBefore(document.createTextNode(m[1]), tx);
    sum.replaceChild(b, tx);
  }

  /* ── the band's own progress ──────────────────────────────────────────── */

  /* Under the rows: the stars of the band just played, and how many it still
     wants. Written when the screen opens, shown with the way out. */
  function writeMeter() {
    if (!meter) return;
    meter.innerHTML = "";
    var last = LV.last();
    if (!last || last.level > LV.count()) return;
    var bands = CZ.bandsOf(), b = bands[CZ.bandIndexOf(bands, last.level)], left = b.max - b.stars;
    var src = CZ.shellArt("sticker") || CZ.shellArt("star");
    var line = left <= 0 ? t("worldFull") : left === 1 ? t("starLeft") : t("starsLeft").replace("{n}", left);
    meter.innerHTML = '<div class="in">' + (src ? CZ.imgTag(src) : "") +
      '<span class="tx"><span>' + line + "</span>" +
      '<span class="bar"><s style="width:' + Math.round(b.stars / b.max * 100) + '%"></s></span></span>' +
      "<b>" + b.stars + "/" + b.max + "</b></div>";
  }

  /* ── the round's result ───────────────────────────────────────────────── */

  /* AFTER the level layer has read it (the hooks chain in the order they
     were registered, and levels.js registered first): the title a mobile
     player expects, and whether a record fell. */
  function onResult(result) {
    var last = CZ.levelled() ? LV.last() : null;
    var st = last ? last.stars : (result.stars || 0);
    wasRecord = false;
    if (last) {
      if (TITLES === "mobile" && st > 0) result.title = t(st === 3 ? "perfect" : "clear");
      /* "none" leaves every round untitled, as the lab draws it: a loss is
         said by the red ground, the empty stars and the RETRY */
      if (screen) toggle(screen, "cz-notitle", TITLES === "none");
      var now = LV.info(last.level);
      /* a word of praise over a missed objective would contradict the screen */
      wasRecord = !!(st > 0 && bestBefore > 0 && now && now.best > bestBefore);
    }
    if (rec) rec.textContent = up(t("record"));
    if (screen) {
      toggle(screen, "cz-win", st > 0);
      toggle(screen, "cz-bad", !!last && st === 0);
      toggle(screen, "cz-behind", false);
    }
    writeMeter();
  }

  function onState(state) {
    /* the best this level had on the way IN, for the record tag */
    if (state === "playing" && CZ.levelled()) {
      var n = LV.current(), f = n ? LV.info(n) : null;
      bestBefore = f ? f.best : 0;
    }
    if (card) toggle(card, "show", state === "end");
    if (state !== "end") { confetti(false); return; }
    /* the meta layer's own nodes exist from the first end screen on */
    var ro = screen && screen.__czRo;
    if (ro) { if ($("mt-gain")) ro.observe($("mt-gain")); if ($("mt-end")) ro.observe($("mt-end")); }
    fit();
    /* NO ROOM LEFT FOR THE CHARACTER — a long column on a short frame — and
       it goes back behind it, as the motor stands it. Measured once the
       column has been laid out. */
    setTimeout(function () {
      var ch = $("eo-char");
      if (screen && ch && !screen.classList.contains("hidden")) {
        toggle(screen, "cz-behind", ch.offsetHeight < 170);
        fit();
      }
    }, 60);
  }

  CZ.onMount(function () {
    build();
    W.onResult(onResult);
    W.onState(onState);
  });
})();
