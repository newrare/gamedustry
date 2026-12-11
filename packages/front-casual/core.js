/*
  front-casual — a game's front end drawn the way a mobile player already
  knows it: the doors as big labelled buttons around one Play that shines, the
  levels as cards that open, a ribbon over the score.

  THIS IS A FRONT (docs/FRONTS.md), a package of its own, and the one every
  game loads with: the builder's default (tools/build/build.mjs, FRONTS and
  DEFAULT_FRONT), written into `CONFIG.web.front` with nothing asked of the
  manifest. The shell under it is the one every game has: the views and the
  cards, the wallet, the save, the economy, the round. A front draws; it owns
  no state.

  THE HOME IS THIS FRONT'S unless the game kept its painted hub
  (`web.home: "village"`): the shell's village then stands, menu.js and toy.js
  step aside, and everything else below is unchanged.

    core.js     this file — the settings, the words, the look, THE BUTTON,
                and `window.__CZ__`, the handle the other files share
    topbar.js   the wallet band, re-dressed as a mobile top bar (one capsule)
    menu.js     the home — the view the shell calls "village"
    toy.js      the home's toy — the player's stickers, as the day's plaything
    stages.js   the levels as cards — a skin of the shell's map
    board.js    the levels as a board of roads on islets — the other skin
    end.js      the score screen, re-dressed
    boot.js     mounts the four, once the page is ready

  WHAT IT LOOKS LIKE IS WRITTEN ONCE, in defaults.json beside this file — the
  "Copy settings" of the lab pages that chose it (lab/mobile-menu.html,
  lab/mobile-stages.html, lab/mobile-end-screen.html, lab/mobile-navbar.html).
  The builder merges a game's own `web.casual` over it, so a manifest holds
  only what that game changes, and reads `stages.map` off the map library
  (assets/image/map/islets.json). What reaches this file is the whole block:

    "web": {
      "front": "casual",
      "casual": {
        "look":   { "material", "colors", "playc", "radius", "idle" },
        "bar":    { "style", "size", "plus", "items" },
        "menu":   { "icons", "size", "labels", "badges", "sub", "bg", "veil",
                    "logo", "hero", "toy" },
        "stages": { "layout": "cards" | "board",
                    cards: "shape", "size", "stars", "gifts", "zero", "sticky",
                    "bg", "veil" — board: "marker", "map", "seed", "parallax",
                    "clouds", "fogCover", "floats", "board" },
        "end":    { "titles", "record", "recShape", "recPlace", "rows", "meter",
                    "rays", "confetti", "arch", "bg", "veil" }
      }
    }

  ONE LAYOUT PER SCREEN is built — the menu's dock, the end's ribbon card —
  and two for the stages: the world cards and the board. The lab holds more
  of each; one ships the day a game picks it.

  ES5-ish on purpose, like the shell it stands on.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  if (!W) return;                       // not a web build

  var CONFIG = W.CONFIG;

  /* the front's own controls wobble as the motor's do (shell.js, Jelly): a
     door's FACE moves, its word standing still under it */
  if (W.Jelly) {
    W.Jelly.also(".czb", ".czb-face");
    W.Jelly.also("#web-hud .mt-chip.door, #web-hud .cz-tk, #web-hud .mt-lv.door, .cz-gear, .wv-tab, .wv-ctl", null);
  }
  var WEB = CONFIG.web || {};
  /* The builder only ships these files to a game that asked for them; the
     guard is for a page that loads them by hand. */
  if (WEB.front !== "casual") return;

  var VW = window.__VIEW__;
  var MENU = window.__MENU__;
  var MODAL = window.__MODAL__;
  var DOORS = window.__DOORS__;
  if (!VW || !MENU || !MODAL || !DOORS) return;   // the shell this front stands on is absent

  var LV = window.__LEVELS__ || null;
  var MT = window.__META__ || null;
  var SPEC = WEB.casual || {};
  var up = W.upper;

  function levelled() { return !!(LV && LV.active()); }
  function metaed() { return !!(MT && MT.active()); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  /* a setting of the manifest, with what the lab page opens on when it is absent */
  function opt(from, k, d) { return from && from[k] != null ? from[k] : d; }

  /* ── 0. strings ───────────────────────────────────────────────────────── */

  /* Only what the shell does not already say: every door's word is its
     role's (`__DOORS__.label`), and Play, Replay, the band names, the
     objectives and level 0's own words are levels.js's and menu.js's.
     Normal case; `upper` shouts. */
  var STRINGS = {
    en: {
      world: "World", stages: "Levels", next: "Next", perfect: "Perfect!", clear: "Level complete",
      record: "New record", lockedTx: "Clear the level before it to open this one.",
      starsLeft: "{n} more stars in this world", starLeft: "1 more star in this world",
      worldFull: "Every star of this world", notices: "Notifications"
    },
    fr: {
      world: "Monde", stages: "Stages", next: "Suivant", perfect: "Parfait !", clear: "Stage terminé",
      record: "Nouveau record", lockedTx: "Termine le stage précédent pour ouvrir celui-ci.",
      starsLeft: "Encore {n} étoiles dans ce monde", starLeft: "Encore 1 étoile dans ce monde",
      worldFull: "Toutes les étoiles de ce monde", notices: "Notifications"
    }
  };
  function t(k) { return (STRINGS[W.Lang.code()] || STRINGS.en)[k]; }
  function num(v) { return Number(v).toLocaleString(W.Lang.code() === "fr" ? "fr-FR" : "en-US"); }

  /* ── 1. the look ──────────────────────────────────────────────────────── */

  /* The pair a button is GIVEN: its role's on the home, its band's on the
     stages. What a colour scheme makes of the pair is kit.css's. */
  var ROLE_C = {
    map: ["#8ce99a", "#2b8a3e"], shop: ["#ffd43b", "#f08c00"], album: ["#74c0fc", "#1c7ed6"],
    ranking: ["#b197fc", "#6741d9"], daily: ["#ff8787", "#e03131"], cards: ["#ffa94d", "#e8590c"],
    options: ["#adb5bd", "#495057"], help: ["#adb5bd", "#495057"], home: ["#adb5bd", "#495057"],
    deck: ["#ffa94d", "#e8590c"], infirmary: ["#63e6be", "#0ca678"], prison: ["#ced4da", "#5c6470"],
    recruit: ["#ffd43b", "#e67700"], defense: ["#74c0fc", "#1864ab"], mode: ["#da77f2", "#9c36b5"],
    replay: ["#74c0fc", "#1c7ed6"]
  };
  var BAND_C = [["#8ce99a", "#2b8a3e"], ["#74c0fc", "#1c7ed6"], ["#b197fc", "#6741d9"],
                ["#ffa94d", "#e8590c"], ["#ff8787", "#c92a2a"]];
  var GOLD_C = ["#ffe680", "#f59f00"];
  /* The colour Play wears: the game's own CTA by default (kit.css). */
  var PLAY_C = {
    green: ["#c0f56e", "#3fae1f", "#0e2a05", "rgba(255,255,255,.35)"],
    gold: ["#ffe680", "#ff9d00", "#3d2200", "rgba(255,255,255,.35)"],
    red: ["#ff8a8a", "#e02f45", "#ffffff", "rgba(0,0,0,.4)"],
    accent: ["color-mix(in srgb, var(--cz-accent2) 70%, #fff)", "var(--cz-accent2)", "#ffffff", "rgba(0,0,0,.4)"]
  };
  /* `jelly` is the motor's own material (motor.css, BUTTON) and the look
     that ships; `glass`, which it replaced, reads as it. */
  var MATERIALS = { flat: 1, raised: 1, gloss: 1, candy: 1, clay: 1, jelly: 1, neon: 1, sticker: 1, glow: 1, royal: 1 };
  var SCHEMES = { role: 1, pastel: 1, deep: 1, tint: 1, ramp: 1, duo: 1, accent: 1, brand: 1, gold: 1, plate: 1, light: 1 };

  /* Written on #frame, so a button anywhere in the frame — a view, a card,
     the end screen — wears the same material. */
  function dressFrame() {
    var f = $("frame"), look = SPEC.look || {};
    if (!f) return;
    var mat = look.material === "glass" ? "jelly" : MATERIALS[look.material] ? look.material : "jelly";
    var col = SCHEMES[look.colors] ? look.colors : "role";
    f.classList.add("cz", "cz-mt-" + mat, "cz-cl-" + col);
    if (opt(look, "idle", true)) f.classList.add("cz-idle");
    if (look.radius != null) f.style.setProperty("--cz-rad", String(look.radius));
    var pc = PLAY_C[look.playc];
    if (pc) {
      f.style.setProperty("--cz-pl-a", pc[0]); f.style.setProperty("--cz-pl-b", pc[1]);
      f.style.setProperty("--cz-pl-t", pc[2]); f.style.setProperty("--cz-pl-sh", pc[3]);
    }
  }

  /* ── 2. the button ────────────────────────────────────────────────────── */

  function art(role) { return (CONFIG.art && CONFIG.art[role]) || null; }
  function shellArt(role) { return (CONFIG.shellArt && CONFIG.shellArt[role]) || null; }
  function imgTag(src) { return '<img src="' + src + '" alt="" draggable="false">'; }

  var seq = 0;                           // the order of arrival, for the entrance

  /* `o`: kind (sq | ico | pill | node), role, c [a, b], pic (html), house,
     label, inside (the word sits in the face), cls, badge (a slot for a
     number). */
  function button(o) {
    var b = el("button", "czb czb-" + o.kind + (o.cls ? " " + o.cls : "") + (seq % 2 ? " alt" : ""));
    b.type = "button";
    if (o.role) b.setAttribute("data-role", o.role);
    var c = o.c || ROLE_C[o.role] || ROLE_C.options;
    b.style.setProperty("--r1", c[0]); b.style.setProperty("--r2", c[1]);
    b.style.setProperty("--i", String(seq++));
    var face = el("span", "czb-face");
    /* `art`: a painted pictogram (menu.js, bicon), which stands bigger */
    if (o.pic) face.appendChild(el("span", "czb-ic" + (o.house ? " house" : "") + (o.pic.indexOf("btn-art") >= 0 ? " art" : ""), o.pic));
    var word = null;
    if (o.label != null) word = el("span", "czb-lb");
    if (word && o.inside) face.appendChild(word);
    /* what the material lays OVER what the face holds (kit.css, jelly), and
       the glint that crosses the one to press */
    face.appendChild(el("span", "czb-glint"));
    var badge = null;
    if (o.badge) { badge = el("span", "czb-badge"); badge.hidden = true; face.appendChild(badge); }
    b.appendChild(face);
    if (word && !o.inside) b.appendChild(word);
    if (word) setWord(b, word, o.label);
    return { node: b, word: word, badge: badge };
  }
  function setWord(b, word, label) {
    word.textContent = up(label || "");
    b.setAttribute("aria-label", label || "");
  }

  /* A COUNT, CENTRED ON ITS INK. CSS centres a glyph's advance box, and a
     figure is not drawn in the middle of its box: Orbitron's 1 is a stem on
     the right with a flag hanging out to the left, so its box sits dead
     centre in the disc and the stem — the part the eye reads — stands 3 px
     to the right of it. So the string is drawn once on a canvas, in the
     badge's own face, and what goes on the disc's centre is the centre of its
     INK: the centroid of the alpha, which weighs a stem more than a flag. The
     badge reads the difference as `--cz-nx`, in em, and moves its two
     paddings by it, so its width does not change. One measure per face and
     string, kept — and taken once the face has loaded, since the fallback
     draws another 1. */
  var INK_PX = 96, INK_MAX = 0.12, inkCache = {};
  function inkShift(font, s) {
    var cv = document.createElement("canvas"), c = cv.getContext("2d");
    if (!c) return 0;
    c.font = font;
    var adv = c.measureText(s).width;
    if (!adv) return 0;
    var w = cv.width = Math.ceil(adv) + INK_PX * 2, h = cv.height = INK_PX * 2;
    c = cv.getContext("2d");
    c.font = font; c.textBaseline = "middle"; c.fillStyle = "#fff";
    c.fillText(s, INK_PX, INK_PX);
    var d;
    try { d = c.getImageData(0, 0, w, h).data; } catch (e) { return 0; }
    var sum = 0, mass = 0;
    for (var x = 0; x < w; x++) {
      var col = 0;
      for (var y = 0; y < h; y++) col += d[(y * w + x) * 4 + 3];
      sum += col * (x + 0.5); mass += col;
    }
    if (!mass) return 0;
    var k = (sum / mass - (INK_PX + adv / 2)) / INK_PX;
    return Math.max(-INK_MAX, Math.min(INK_MAX, k));
  }
  /* writes `s` in a badge and centres it; the badge's rule reads `--cz-nx`.
     A badge already showing `s`, centred, is left alone: getComputedStyle
     forces a style recalc of the whole page, and a caller repainting its
     badges while a round moves its pieces (stratideck's battles) paid one
     per call. */
  function count(node, s) {
    if (node._czc === s && node.textContent === s) return;
    if (node.textContent !== s) node.textContent = s;
    if (!s) { node._czc = s; return; }
    var cs = window.getComputedStyle(node);
    if (!cs || !cs.fontFamily) return;           // not in the document yet
    var font = cs.fontWeight + " " + INK_PX + "px " + cs.fontFamily, key = font + "|" + s;
    function apply() {
      if (inkCache[key] == null) inkCache[key] = inkShift(font, s);
      if (node.textContent === s) { node.style.setProperty("--cz-nx", inkCache[key].toFixed(3) + "em"); node._czc = s; }
    }
    if (inkCache[key] != null) { apply(); return; }
    var fonts = document.fonts, p = null;
    try { p = fonts && fonts.load ? fonts.load(font, s) : null; } catch (e) { p = null; }
    if (p && p.then) p.then(apply, apply); else apply();
  }

  /* PLAY: the word, and what it starts. */
  function playButton(o) {
    var b = el("button", "czb czb-play is-play" + (o.cls ? " " + o.cls : ""));
    b.type = "button";
    b.setAttribute("data-role", o.role || "play");
    b.style.setProperty("--i", String(seq++));
    var face = el("span", "czb-face");
    /* `solid`: the play triangle is a shape and is filled; any other
       pictogram stays the stroke it is */
    var ic = el("span", "czb-ic");
    function glyph(name) {
      ic.innerHTML = MENU.bicon(name);
      ic.classList.toggle("art", ic.innerHTML.indexOf("btn-art") >= 0);
      ic.classList.toggle("solid", name === "play");
    }
    glyph(o.icon || "play");
    face.appendChild(ic);
    var tx = el("span", "czb-tx"), main = el("b"), sub = el("i");
    tx.appendChild(main); tx.appendChild(sub);
    face.appendChild(tx);
    face.appendChild(el("span", "czb-glint"));
    b.appendChild(face);
    return {
      node: b,
      icon: glyph,
      set: function (label, under) {
        main.textContent = up(label || "");
        sub.textContent = up(under || "");
        sub.hidden = !under;
        b.setAttribute("aria-label", (label || "") + (under ? " " + under : ""));
      }
    };
  }

  /* three stars, lit or not: the shell's painted star where the build has it */
  function stars3(n) {
    var src = shellArt("star"), h = "";
    for (var i = 1; i <= 3; i++) {
      h += src ? '<img src="' + src + '" alt=""' + (i <= n ? "" : ' class="off"') + ">"
               : '<svg viewBox="0 0 24 24"' + (i <= n ? "" : ' class="off"') +
                 '><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
    }
    return '<span class="cz-st3">' + h + "</span>";
  }

  /* HOW HOT A LEVEL IS: the five flames the shell's own map card draws
     (levels.js, `writeFlames`) — same rungs, same classes, so levels.css
     colours them — under the shell's word for it. `d` is 0..1. */
  function flames(d) {
    var v = 1 + (d < 0 ? 0 : d > 1 ? 1 : d) * 4, out = "", i, cls;
    for (i = 1; i <= 5; i++) {
      cls = v >= i ? "on" : v > i - 1 ? "half" : "off";
      out += '<span class="lv-fl f' + i + " " + cls + '">' + MENU.icon("flame", "fl-ico") + "</span>";
    }
    var word = (LV && LV.text("difficulty")) || "";
    return '<div class="cz-diff" aria-label="' + word + " " + Math.round(v) + '/5"><span class="lbl">' +
           up(word) + '</span><span class="flames">' + out + "</span></div>";
  }

  /* ── 3. a view's ground ───────────────────────────────────────────────── */

  function sceneOf(bg) {
    var key = bg === "desk" ? "backgroundDesk" : bg === "phone" ? "backgroundPhone" : "backgroundHome";
    return art(key) || art("backgroundHome") || art("backgroundPhone") || null;
  }
  function sceneNode(bg) {
    var frag = document.createDocumentFragment();
    var sc = el("div", "cz-scene"), src = sceneOf(bg);
    if (src) sc.style.backgroundImage = "url(" + src + ")";
    frag.appendChild(sc);
    frag.appendChild(el("div", "cz-veil"));
    return frag;
  }

  /* every button lands, one after the other, each time a screen is come to */
  function enter(box) {
    box.classList.remove("cz-enter");
    void box.offsetWidth;
    box.classList.add("cz-enter");
    setTimeout(function () { box.classList.remove("cz-enter"); }, 1400);
  }

  /* ── 4. the bands of the climb ────────────────────────────────────────── */

  /* The thirty, as levels.js files them: by the game's own split where it
     names one (`web.levels.bands.from`), by the row of the climb otherwise.
     The stages draw them; the end screen reads the one just played. */
  function bandsOf() {
    var out = [], n, i;
    for (i = 0; i < 5; i++) out.push({ i: i, name: "", levels: [], stars: 0, open: false, cleared: 0 });
    for (n = 1; n <= LV.count(); n++) {
      var f = LV.info(n), b = out[Math.min(4, f.band)];
      b.levels.push(f); b.name = f.bandName; b.stars += f.stars;
      if (f.open) b.open = true;
      if (f.stars > 0) b.cleared++;
    }
    var live = [];
    for (i = 0; i < 5; i++) if (out[i].levels.length) { out[i].max = out[i].levels.length * 3; live.push(out[i]); }
    return live;
  }
  function bandIndexOf(bands, n) {
    for (var i = 0; i < bands.length; i++)
      for (var j = 0; j < bands[i].levels.length; j++) if (bands[i].levels[j].n === n) return i;
    return 0;
  }

  /* ── 5. the handle, and the mount ─────────────────────────────────────── */

  var mounts = [];

  /* THE FRONT, AS THE SHELL SEES IT (docs/FRONTS.md): its name, and the
     parts of the shell it draws itself. stages.js adds `map`. */
  /* `splash: false` — this front's home wears the game's logotype itself
     (menu.js, `cz-logo`), so the shell's title screen would be the same
     picture twice: it is never shown and the home opens as soon as the game
     has loaded (packages/webshell/menu.js, `direct`). */
  /* ...UNLESS THE GAME KEPT ITS PAINTED HUB AS THE HOME (`web.home:
     "village"`). The shell's village then stands — it is loaded before this
     file and has already published its handle — so this front draws no home
     of its own (menu.js and its toy step aside), the title screen keeps its
     two seconds in front of the hub, and everything else is this front's:
     the buttons, the top bar, the level map, the score screen. */
  var OWN_HOME = !window.__VILLAGE__;
  window.__FRONT__ = { name: "casual", splash: !OWN_HOME };

  window.__CZ__ = {
    W: W, CONFIG: CONFIG, WEB: WEB, SPEC: SPEC,
    VW: VW, MENU: MENU, MODAL: MODAL, DOORS: DOORS, LV: LV, MT: MT,
    levelled: levelled, metaed: metaed, ownHome: OWN_HOME,
    $: $, el: el, opt: opt, up: up, t: t, num: num,
    art: art, shellArt: shellArt, imgTag: imgTag,
    ROLE_C: ROLE_C, BAND_C: BAND_C, GOLD_C: GOLD_C,
    button: button, setWord: setWord, count: count, playButton: playButton, stars3: stars3, flames: flames,
    resetSeq: function () { seq = 0; },
    sceneOf: sceneOf, sceneNode: sceneNode, enter: enter,
    bandsOf: bandsOf, bandIndexOf: bandIndexOf,
    /* a file registers what it does once the page is ready; boot.js runs them
       in the order the files were loaded */
    onMount: function (fn) { mounts.push(fn); },
    mount: function () {
      dressFrame();
      for (var i = 0; i < mounts.length; i++) mounts[i]();
      mounts = [];
    }
  };
})();
