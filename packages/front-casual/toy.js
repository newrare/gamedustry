/*
  front-casual — the TOY of the home: something useless to fiddle with, behind
  the buttons (lab/mobile-menu.html, the Toy section, where every piece of it
  was tried).

  IT CHANGES NOTHING. No menu, no round, no save but its own: a press that
  lands on a door is never looked at, and the buttons are colliders and
  nothing more — their boxes are read off the DOM twice a second, and what a
  hit does to one is an animation ADDED on top of whatever transform it
  already wears.

  THE COLLECTION IS WHAT FEEDS IT. The objects are the stickers the player
  OWNS and no other, so an empty album is an empty menu and a sticker won is
  one more thing on the home:

    one at first    a visit opens on ONE (`start`), and the rest of the
                    collection walks in out of the album's own door, one more
                    every `every` seconds the player leaves the screen alone —
                    a tap starts that wait again — up to `max`: a menu that
                    fills up while it is left to itself, and stops when the
                    album has nothing more to give
    just won        a sticker the album did not hold jumps that queue: it is
                    thrown out of the door at once, ringed in gold

  ONE BACKGROUND TOY A DAY, and the game picks it: bouncers, a ball pit,
  bubbles, an orbit around the character, a board the player dresses. Five
  days are the five toys in an order drawn for that stretch of five (so each
  is met once before any comes back, and never twice running), read off the
  shell's own clock — a day moved in the DEV view is a toy changed. `?toy=`
  pins one for a load, `pick` in the manifest pins one for good.

  THE EXTRAS ARE THERE EVERY DAY, since they stack and none fights another:
  the character answers a poke, sulks after five and falls asleep as its own
  SHADOW; the wallet lets go of what it holds — a coin bounces out of its
  chip, a ticket falls out of its own like a sheet of paper, and the figure
  goes down as one leaves and back up as it comes home; one sticker peeks from
  behind a button; a held finger draws the objects in; a finger leaves a
  trail; Play hops when nobody touches anything.

  THE WALLET'S TWO CHIPS ARE DOORS EVERYWHERE ELSE and stay so: only on the
  home — where the shop and the album each have a button of their own — does
  a tap on one let something out, and the "+" is still the shop.

  What it reads: the meta layer's collection and wallet (`__META__`), the
  shell's clock (`W.Dev.now`), the house sound kit (`Sound.ui`). What it
  writes: the board the player stuck, `toy:<slug>` in Store, and two figures
  of the top bar for as long as something is out of them.

  The manifest's share, all of it optional (`web.casual.menu.toy`): `false`
  turns the toy off; an object retunes it — `pick` ("daily" or one toy),
  `start`, `every`, `max`, `sleep`, and a switch a piece: `poke`,
  `wallet`, `peek`, `magnet`, `trail`, `hop`, `shake`.

  ES5-ish, like the rest of the package.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ) return;
  /* no home of this front's, no toy: the painted hub is the home here
     (`web.home: "village"`, core.js) */
  if (!CZ.ownHome) return;

  var W = CZ.W, VW = CZ.VW, MT = CZ.MT, MODAL = CZ.MODAL;
  var $ = CZ.$, opt = CZ.opt, art = CZ.art, shellArt = CZ.shellArt;
  var MENU_S = CZ.SPEC.menu || {};
  if (MENU_S.toy === false) return;
  var S = MENU_S.toy && typeof MENU_S.toy === "object" ? MENU_S.toy : {};

  var FW = 720, TAU = Math.PI * 2, CRUISE = 150;
  var TOYS = ["bounce", "pit", "bubbles", "orbit", "board"];
  var START = opt(S, "start", 1);       // the stickers a visit opens on
  var EVERY = opt(S, "every", 15);      // seconds left alone before one more walks in
  var MAX = opt(S, "max", 14);          // the most the home holds at once
  var SLEEP = opt(S, "sleep", 20);      // seconds untouched before the character dozes off
  var ON = {
    poke: opt(S, "poke", true), wallet: opt(S, "wallet", true), peek: opt(S, "peek", true),
    magnet: opt(S, "magnet", true), trail: opt(S, "trail", true), hop: opt(S, "hop", true),
    shake: opt(S, "shake", true)
  };

  var box = null, cv = null, ctx = null, fcv = null, fctx = null, dpr = 1;
  var FH = 1280, FK = 1, FX = 0, FY = 0;          // the frame: its height, and screen px → design px
  var running = false, then = 0;
  var pics = {}, tints = ["#74c0fc", "#ffd43b", "#ffffff"];

  var sim = {
    mode: null, pin: null,
    bodies: [], parts: [], loose: [], board: [], pokes: [],
    pool: [], fresh: [], known: null,   // the collection: still to walk in, just won, already seen
    cols: [], colT: 0, lid: 0,
    ptr: null, grab: null, hold: null,
    t: 0, idle: 0, calm: 0, hopAt: 0, sulk: 0, asleep: false,
    peek: null, peekT: 2
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pic(src) {
    if (!src) return null;
    if (!pics[src]) { pics[src] = new Image(); pics[src].src = src; }
    return pics[src];
  }
  function ready(im) { return !!im && im.complete && im.naturalWidth > 0; }
  function sticker(n) { return MT.art(n); }

  /* ── 0. which toy today ───────────────────────────────────────────────── */

  function hash(s) {
    var h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  /* the five toys, in the order one stretch of five days meets them */
  function order(block) {
    var h = (hash(String(W.CONFIG.slug || "")) ^ (block * 2654435761)) >>> 0, out = TOYS.slice();
    for (var i = out.length - 1; i > 0; i--) {
      h = (h * 1664525 + 1013904223) >>> 0;
      var j = (h >>> 8) % (i + 1), t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function toyOfDay(day) {
    var n = TOYS.length, block = Math.floor(day / n), o = order(block), prev = order(block - 1);
    /* never the same toy two days running, across a seam either: the swap
       touches the first two places only, so a stretch's last day is its own */
    if (o[0] === prev[n - 1]) { o[0] = o[1]; o[1] = prev[n - 1]; }
    return o[((day % n) + n) % n];
  }
  /* the shell's day, as the daily road counts it: the local calendar, off a
     clock the DEV view can move */
  function dayNum() {
    var d = new Date(W.Dev ? W.Dev.now() : Date.now());
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function known(m) { return m === "none" || TOYS.indexOf(m) >= 0; }
  function pick() {
    if (sim.pin) return sim.pin;
    var m = null;
    try { m = /[?&#]toy=([a-z]+)/.exec(location.search + location.hash); } catch (e) {}
    if (m && known(m[1])) return m[1];
    if (typeof S.pick === "string" && S.pick !== "daily" && known(S.pick)) return S.pick;
    return toyOfDay(dayNum());
  }

  /* ── 1. sound: the house kit, and a quiet home ────────────────────────── */

  var RATES = [1, 1.12, 1.26, 1.33, 1.5, 1.68, 1.89, 2];
  var rung = 0, rungAt = 0, knockAt = 0;
  function snd(role, vol, rate) { try { W.Sound.ui(role, vol, rate); } catch (e) {} }
  /* a pop is the next note up while the pops keep coming */
  function pling() {
    var now = performance.now();
    rung = now - rungAt < 1500 ? (rung + 1) % RATES.length : 0;
    rungAt = now;
    snd("tick", 0.5, RATES[rung]);
  }
  /* a blow on a button is heard only while the player is the one stirring
     things: a home left alone makes no noise */
  function knock(v) {
    var now = performance.now();
    if (sim.idle > 2.5 || now - knockAt < 130) return;
    knockAt = now;
    snd("tick", 0.16, 0.6 + Math.min(0.5, v / 2400));
  }

  /* ── 2. the frame, and what stands in it ──────────────────────────────── */

  function metrics() {
    var f = $("frame"), r = f.getBoundingClientRect();
    FK = FW / (r.width || FW); FX = r.left; FY = r.top;
    FH = f.offsetHeight || 1280;
  }
  function rectOf(node) {
    var r = node.getBoundingClientRect();
    return { x: (r.left - FX) * FK, y: (r.top - FY) * FK, w: r.width * FK, h: r.height * FK };
  }
  /* the canvases follow the frame's height and the screen's density, capped:
     a sticker is 80 to 100 px, and twice that is all a phone can show of it */
  function fit() {
    var d = clamp((W.view && W.view.dpr) || 1, 1, 2), w = Math.round(FW * d), h = Math.round(FH * d);
    dpr = d;
    if (cv && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
    if (fcv && (fcv.width !== w || fcv.height !== h)) { fcv.width = w; fcv.height = h; }
  }

  /* what a hit does to a button: pushed along the blow, then back */
  function nudge(node, kf, ms) {
    var frames = [];
    for (var i = 0; i < kf.length; i++) frames.push({ transform: kf[i] });
    try { node.animate(frames, { duration: ms, easing: "ease-out", composite: "add" }); } catch (e) {}
  }
  function shake(node, nx, ny, power) {
    if (!ON.shake || !node) return false;
    var now = performance.now();
    if (now - (node.__czHit || 0) < 240) return false;
    node.__czHit = now;
    var a = clamp(power / 160, 0.7, 2.4) * 3.2;
    function at(k, r) {
      return "translate(" + (-nx * a * k).toFixed(1) + "px," + (-ny * a * k).toFixed(1) + "px) rotate(" + (a * r).toFixed(2) + "deg)";
    }
    nudge(node, [at(0, 0), at(2, 0.5), at(-1.2, -0.4), at(0.6, 0.2), at(0, 0)], 340);
    return true;
  }

  /* THE COLLIDERS: every face of the home, and the pieces of the top bar */
  function colliders() {
    metrics(); fit();
    var out = [], i, list, n, c;
    list = box.querySelectorAll(".czb-face");
    for (i = 0; i < list.length; i++) {
      n = list[i]; c = rectOf(n);
      if (c.w < 4) continue;
      c.el = n.closest(".czb") || n;
      c.top = false;
      if (Math.abs(c.w - c.h) < 3) {
        var br = getComputedStyle(n).borderTopLeftRadius;
        c.round = br.indexOf("%") > 0 ? parseFloat(br) >= 50 : parseFloat(br) >= c.w / 2 - 1;
      }
      out.push(c);
    }
    var hud = $("web-hud");
    list = hud ? hud.querySelectorAll(".mt-band.full .mt-lv, .mt-band.full .mt-chip, .mt-band.full .cz-tk, .mt-band.full .cz-gear, .mt-band.full .mt-dev") : [];
    sim.lid = 0;
    for (i = 0; i < list.length; i++) {
      n = list[i]; c = rectOf(n);
      if (c.w < 4) continue;
      c.el = n; c.top = true;
      out.push(c);
      /* the top bar is a LID: nothing gets above it, where it would be lost */
      sim.lid = Math.max(sim.lid, c.y + c.h + 6);
    }
    /* ...and the bar is one capsule: its foot is the lid, not the pills' */
    var cap = hud && hud.querySelector(".mt-band.full");
    if (cap && cap.getClientRects().length) { c = rectOf(cap); sim.lid = Math.max(sim.lid, c.y + c.h + 6); }
    return out;
  }
  function lid(b, e, quiet) {
    if (b.y >= sim.lid + b.r) return;
    b.y = sim.lid + b.r;
    if (b.vy >= 0) return;
    var v = -b.vy;
    b.vy = v * e;
    if (v < quiet) return;
    for (var i = 0; i < sim.cols.length; i++) {
      var c = sim.cols[i];
      if (c.top && b.x > c.x && b.x < c.x + c.w && shake(c.el, 0, -1, v)) knock(v);
    }
  }
  /* a disc against a collider: the way out and how deep, or nothing */
  function touch(b, c) {
    var dx, dy, d, pen;
    if (c.round) {
      dx = b.x - (c.x + c.w / 2); dy = b.y - (c.y + c.h / 2); d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      pen = b.r + c.w / 2 - d;
      return pen > 0 ? { nx: dx / d, ny: dy / d, pen: pen } : null;
    }
    dx = b.x - clamp(b.x, c.x, c.x + c.w); dy = b.y - clamp(b.y, c.y, c.y + c.h);
    var d2 = dx * dx + dy * dy;
    if (d2 >= b.r * b.r) return null;
    if (d2 > 0.01) { d = Math.sqrt(d2); return { nx: dx / d, ny: dy / d, pen: b.r - d }; }
    /* the centre is inside: out by the nearest side */
    var l = b.x - c.x, r = c.x + c.w - b.x, t = b.y - c.y, u = c.y + c.h - b.y, m = Math.min(l, r, t, u);
    return m === t ? { nx: 0, ny: -1, pen: t + b.r } : m === u ? { nx: 0, ny: 1, pen: u + b.r } :
      m === l ? { nx: -1, ny: 0, pen: l + b.r } : { nx: 1, ny: 0, pen: r + b.r };
  }
  /* bounce off every face; a blow harder than `quiet` shakes its button. The
     top bar is the lid's, not this one's. */
  function bump(b, e, quiet) {
    for (var i = 0; i < sim.cols.length; i++) {
      var c = sim.cols[i];
      if (c.top) continue;
      var h = touch(b, c);
      if (!h) continue;
      b.x += h.nx * h.pen; b.y += h.ny * h.pen;
      var vn = b.vx * h.nx + b.vy * h.ny;
      if (vn >= 0) continue;
      b.vx -= (1 + e) * vn * h.nx; b.vy -= (1 + e) * vn * h.ny;
      if (-vn < quiet) continue;
      if (shake(c.el, h.nx, h.ny, -vn)) knock(-vn);
    }
  }
  function walls(b, e) {
    if (b.x < b.r) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx * e; }
    if (b.x > FW - b.r) { b.x = FW - b.r; if (b.vx > 0) b.vx = -b.vx * e; }
    if (b.y < b.r) { b.y = b.r; if (b.vy < 0) b.vy = -b.vy * e; }
    if (b.y > FH - b.r) { b.y = FH - b.r; if (b.vy > 0) b.vy = -b.vy * e; b.vx *= 0.985; }
  }
  /* two discs: pushed apart, and what they were closing at is shared out */
  function pairs(bs, e) {
    for (var i = 0; i < bs.length; i++) for (var j = i + 1; j < bs.length; j++) {
      var a = bs[i], b = bs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001, pen = a.r + b.r - d;
      if (pen <= 0) continue;
      var nx = dx / d, ny = dy / d;
      a.x -= nx * pen / 2; a.y -= ny * pen / 2; b.x += nx * pen / 2; b.y += ny * pen / 2;
      var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn >= 0) continue;
      var j2 = (1 + e) * vn / 2;
      a.vx += j2 * nx; a.vy += j2 * ny; b.vx -= j2 * nx; b.vy -= j2 * ny;
    }
  }

  /* ── 3. the collection, and how it walks in ───────────────────────────── */

  function owned() {
    var out = [];
    if (!CZ.metaed()) return out;
    for (var i = 1, n = MT.total(); i <= n; i++) if (MT.count(i) > 0 && MT.art(i)) out.push(i);
    return out;
  }
  function has(list, n) { return list.indexOf(n) >= 0; }

  /* What the album holds NOW, against what this visit has already seen of it.
     The first reading is the collection the player came in with: shuffled, it
     is the queue the home fills from. Every one after it can only add — a
     sticker just won, which is owed its entrance — or, after OPTIONS' erase,
     take everything away. */
  function collect() {
    var mine = owned(), first = !sim.known, i, n;
    if (first) sim.known = {};
    function keep(o) { return has(mine, o.n); }
    function mineOnly(k) { return has(mine, k); }
    sim.bodies = sim.bodies.filter(keep);
    sim.pool = sim.pool.filter(mineOnly);
    sim.fresh = sim.fresh.filter(mineOnly);
    if (sim.peek && !has(mine, sim.peek.n)) sim.peek = null;
    var stuck = sim.board.length;
    sim.board = sim.board.filter(keep);
    if (sim.board.length !== stuck) store();
    for (var k in sim.known) if (sim.known.hasOwnProperty(k) && !has(mine, +k)) delete sim.known[k];
    for (i = 0; i < mine.length; i++) {
      n = mine[i];
      if (sim.known[n]) continue;
      sim.known[n] = 1;
      (first ? sim.pool : sim.fresh).push(n);
    }
    if (first) for (i = sim.pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = sim.pool[i]; sim.pool[i] = sim.pool[j]; sim.pool[j] = t;
    }
  }

  function make(n, drop) {
    var a = rnd(0, TAU);
    var b = {
      n: n, src: sticker(n),
      x: rnd(80, FW - 80), y: rnd(Math.max(170, sim.lid + 60), FH - 420),
      vx: Math.cos(a) * CRUISE, vy: Math.sin(a) * CRUISE,
      r: rnd(30, 42), a: rnd(0, TAU), va: rnd(-1, 1), dead: 0, glow: 0,
      rise: rnd(45, 95), f: rnd(0.6, 1.4), ph: rnd(0, TAU)      // a bubble's own climb and sway
    };
    if (drop) {
      b.x = rnd(140, FW - 140);
      b.y = sim.mode === "bubbles" ? FH + b.r + 10 : Math.max(150, sim.lid + b.r + 10);
      b.vx = rnd(-90, 90); b.vy = 260;
    }
    pic(b.src);
    return b;
  }
  /* one more on the home: thrown up out of the album's own door, which is
     where a sticker comes from — ringed in gold when it has just been won */
  function arrive(n, lit) {
    var b = make(n, true), door = box.querySelector('.czb[data-role="album"]');
    if (lit) b.glow = 2.4;
    if (door && sim.mode !== "bubbles") {
      var r = rectOf(door);
      b.x = r.x + r.w / 2; b.y = r.y - b.r - 4;
      b.vx = rnd(-260, 260); b.vy = sim.mode === "pit" ? -1500 : -620;
      nudge(door, ["scale(1)", "scale(1.16)", "scale(.96)", "scale(1)"], 420);
    }
    sim.bodies.push(b);
  }
  /* the day's toy, on the objects the home already holds */
  function setMode(m) {
    if (m === sim.mode) return;
    var back = [], i;
    for (i = 0; i < sim.bodies.length; i++) back.push(sim.bodies[i].n);
    sim.mode = m;
    sim.bodies = []; sim.grab = sim.hold = null;
    if (m === "board" || m === "none") { sim.pool = back.concat(sim.pool); return; }
    for (i = 0; i < back.length; i++) sim.bodies.push(make(back[i], false));
    /* a visit opens on a handful */
    while (sim.bodies.length < START && sim.pool.length) sim.bodies.push(make(sim.pool.shift(), false));
  }

  /* ── 4. particles: sparks, the finger's trail, a ring ─────────────────── */

  function spark(x, y, n, c) {
    for (var i = 0; i < n; i++) {
      var a = rnd(0, TAU), v = rnd(150, 380);
      sim.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 700, life: 0.5, max: 0.5, size: rnd(7, 12), c: c || tints[i % 3] });
    }
  }
  function ring(x, y, size, c) {
    sim.parts.push({ ring: true, x: x, y: y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: size, c: c || "#ffffff" });
  }
  function trail(p) {
    for (var i = 0; i < 2; i++) {
      sim.parts.push({ x: p.x + rnd(-6, 6), y: p.y + rnd(-6, 6), vx: rnd(-30, 30), vy: rnd(-30, 30), g: 0, life: 0.55, max: 0.55, size: rnd(8, 14), c: tints[(sim.parts.length + i) % 3] });
    }
  }

  /* ── 5. what a finger does ────────────────────────────────────────────── */

  function shiver(x, y, r, power) {
    var wave = { x: x, y: y, r: r };
    for (var i = 0; i < sim.cols.length; i++) {
      var h = touch(wave, sim.cols[i]);
      if (h) shake(sim.cols[i].el, h.nx, h.ny, power);
    }
  }
  function pop(b) {
    b.dead = 1.4;
    spark(b.x, b.y, 10);
    ring(b.x, b.y, b.r * 2.6);
    pling();
    shiver(b.x, b.y, 190, 200);          // the buttons standing close shiver away from it
  }
  /* a tap beside them: everything near is blown off */
  function blast(p) {
    ring(p.x, p.y, 300, tints[0]);
    snd("tap", 0.35, 0.6);
    for (var i = 0; i < sim.bodies.length; i++) {
      var b = sim.bodies[i], dx = b.x - p.x, dy = b.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d > 300) continue;
      var f = 1 - d / 300;
      b.vx += dx / d * f * 900; b.vy += dy / d * f * 900;
      if (sim.mode === "pit") b.vy -= f * 500;
    }
  }
  /* the phone shaken: everything jumps, every bubble bursts, the board comes
     unstuck. Nothing in a build calls it but the DEV view. */
  function quake() {
    var i;
    if (!box || sim.mode === "none") return;
    sim.idle = 0;
    if (sim.mode === "board") {
      for (i = 0; i < sim.board.length; i++) peel(sim.board[i], true);
      sim.board = []; store();
      return;
    }
    if (sim.mode === "bubbles") {
      var k = 0;
      sim.bodies.forEach(function (b) {
        if (b.dead > 0) return;
        setTimeout(function () { if (!(b.dead > 0)) pop(b); }, k++ * 90);
      });
      return;
    }
    for (i = 0; i < sim.bodies.length; i++) {
      sim.bodies[i].vx = rnd(-700, 700);
      sim.bodies[i].vy = sim.mode === "pit" ? -rnd(700, 1500) : rnd(-700, 700);
    }
    for (i = 0; i < sim.cols.length; i++) shake(sim.cols[i].el, rnd(-1, 1), rnd(-1, 1), 300);
    snd("tap", 0.4, 0.5);
  }

  /* ── 6. the wallet ────────────────────────────────────────────────────── */

  /* WHAT LEAVES A CHIP IS NO LONGER IN IT: the figure goes down as one comes
     out and back up as it comes home, so it ends where it started. Nothing is
     spent — the save is never touched; the figure on screen is the save's
     minus what is in the air. A coin bounces; a ticket is paper, and falls
     like paper. */
  function chipOf(kind) {
    var hud = $("web-hud");
    return hud ? hud.querySelector(kind === "coin" ? ".mt-band.full .mt-chip.coins" : ".mt-band.full .cz-tk") : null;
  }
  function picOf(kind) {
    var chip = chipOf(kind);
    return chip ? chip.querySelector(kind === "coin" ? ".mt-ci" : ".cz-tki") : null;
  }
  function holds(kind) { return kind === "coin" ? MT.coins() : MT.tickets() + MT.supers(); }
  function outOf(kind) {
    var n = 0;
    for (var i = 0; i < sim.loose.length; i++) if (sim.loose[i].kind === kind) n++;
    return n;
  }
  function wallet() {
    var chip = chipOf("coin"), fig = chip && chip.querySelector("b");
    /* a chip the meta layer is counting up owns its own text (meta.js, countTo) */
    if (fig && !fig.mtRun) fig.textContent = MT.num(Math.max(0, MT.coins() - outOf("coin")));
    if (CZ.topSync) CZ.topSync();        // the tickets are the top bar's figure
  }
  function spend(kind) {
    var chip = chipOf(kind), piece = picOf(kind);
    if (!chip || !piece) return;
    if (outOf(kind) >= Math.min(holds(kind), kind === "coin" ? 10 : 30)) {      // nothing left in there to let go
      nudge(chip, ["translateX(0)", "translateX(-8px)", "translateX(8px)", "translateX(-4px)", "translateX(0)"], 300);
      snd("deny", 0.4);
      return;
    }
    metrics();
    var r = rectOf(piece), hx = r.x + r.w / 2, hy = r.y + r.h / 2;
    if (kind === "coin") {
      sim.loose.push({ kind: kind, x: hx, y: hy, hx: hx, hy: hy, vx: rnd(80, 300) * (Math.random() < 0.5 ? -1 : 1), vy: rnd(120, 300), r: 26, t: 0 });
      snd("coin", 0.4);
    } else {
      sim.loose.push(leaf(kind, shellArt("ticket"), hx, hy, 74, { hx: hx, hy: hy }));
      snd("tick", 0.4, 0.8);
    }
    nudge(chip, ["scale(1)", "scale(.93)", "scale(1)"], 200);
    wallet();
  }
  function home(q) {
    q.done = true;
    var chip = chipOf(q.kind);
    if (chip) nudge(chip, ["scale(1)", "scale(1.14)", "scale(1)"], 260);
    snd(q.kind === "coin" ? "coin" : "tick", 0.35, 1.3);
  }
  /* everything back in its chip, at once: the home is being left, a card is
     up, or the wallet has really changed — a figure must not stay short over
     a screen where nothing is in the air */
  function settle() {
    var had = false;
    sim.loose = sim.loose.filter(function (q) {
      if (q.kind === "sticker") return true;
      had = true; return false;
    });
    if (sim.hold) store();
    sim.ptr = sim.grab = sim.hold = null;
    if (had) wallet();
    return had;
  }

  /* A LEAF: a sheet of paper let go. It slips out, then swings from side to
     side, gliding fast through the middle of a swing and stalling at its
     ends, tilted into its glide and turning over as it goes. One that has a
     home lands on what it meets, lies there a second and flies back; one that
     has none (a sticker peeled off the board) falls out of the frame. */
  function leaf(kind, src, x, y, size, o) {
    var q = {
      kind: kind, src: src, x: x, y: y, size: size, t: 0, state: "fall", rot: 0, flip: 1,
      ph: rnd(0, TAU), w: rnd(2.5, 3.4), amp: rnd(70, 120), tw: rnd(2.4, 3.6),
      gx: rnd(-140, 140), gy: 0, slip: 0.35
    };
    for (var k in o) if (o.hasOwnProperty(k)) q[k] = o[k];
    pic(src);
    return q;
  }
  function leafStep(q, dt) {
    var u, k;
    q.t += dt;
    if (q.state === "home") {
      u = Math.min(1, (q.t - q.t0) / 0.45); k = u * u * (3 - 2 * u);
      q.x = q.sx + (q.hx - q.sx) * k; q.y = q.sy + (q.hy - q.sy) * k - Math.sin(u * Math.PI) * 60;
      q.rot = Math.sin(u * TAU) * 0.5; q.flip = 1;
      if (u >= 1) home(q);
      return;
    }
    if (q.state === "rest") {                                       // lying where it landed
      q.rot += (q.lie - q.rot) * Math.min(1, dt * 9);
      q.flip += (0.5 - q.flip) * Math.min(1, dt * 9);
      if (q.t > q.t0) { q.state = "home"; q.t0 = q.t; q.sx = q.x; q.sy = q.y; }
      return;
    }
    var sw = Math.cos(q.t * q.w + q.ph), lift = Math.max(0, 1 - q.t / q.slip);
    q.gx *= 1 - Math.min(1, dt * 2); q.gy *= 1 - Math.min(1, dt * 2);       // a gust dies down
    q.x = clamp(q.x + (q.amp * q.w * sw * (1 - lift) + q.gx) * dt, 34, FW - 34);
    q.y += ((120 + 190 * Math.abs(sw)) * (1 - lift) - 240 * lift + q.gy) * dt;
    q.rot += (-0.7 * sw * (1 - lift) - q.rot) * Math.min(1, dt * 10);
    q.flip = 0.62 + 0.38 * Math.cos(q.t * q.tw + q.ph);
    if (q.hx == null) { if (q.y > FH + q.size) q.done = true; return; }
    if (q.y < 20) q.y = 20;
    var down = q.y > FH - 26;
    if (down) q.y = FH - 26;
    if (q.t > 0.5) for (var i = 0; i < sim.cols.length; i++) {
      var c = sim.cols[i];
      if (c.top || c.y < 520) continue;                             // a sheet takes its time: nothing high up catches it
      var h = touch({ x: q.x, y: q.y, r: 18 }, c);
      if (!h) continue;
      q.x += h.nx * h.pen; q.y += h.ny * h.pen;
      if (h.ny < -0.5 && q.gy > -60) down = true;
    }
    if (down) { q.state = "rest"; q.t0 = q.t + 1.1; q.lie = rnd(-0.25, 0.25); }
  }
  /* a tap near a falling sheet is a breath under it */
  function gust(p) {
    for (var i = 0; i < sim.loose.length; i++) {
      var q = sim.loose[i];
      if (q.kind === "coin" || q.state !== "fall") continue;
      var dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d > 260) continue;
      var f = 1 - d / 260;
      q.gx += dx / d * f * 520; q.gy -= f * 620;
    }
  }

  /* ── 7. the sticker board ─────────────────────────────────────────────── */

  /* The home dressed with the stickers the player owns. A tap on the
     background sticks the next one there, a drag moves it, a tap on it peels
     it off — it falls like paper and is free again. Kept per game, as a
     player's own menu is, and shown on the days the board is the toy. */
  var BOARD_KEY = "toy:" + (W.CONFIG.slug || "game");
  function load() {
    var raw = null, out = [];
    try { raw = W.Store.get(BOARD_KEY, null); } catch (e) {}
    var list = raw && raw.b;
    if (!list || !list.length) return out;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it && it.n >= 1 && typeof it.x === "number" && typeof it.y === "number") out.push({ n: it.n, x: it.x, y: it.y, a: +it.a || 0, pop: 0 });
    }
    return out;
  }
  function store() {
    var b = [];
    for (var i = 0; i < sim.board.length; i++) {
      var it = sim.board[i];
      b.push({ n: it.n, x: Math.round(it.x), y: Math.round(it.y), a: +it.a.toFixed(2) });
    }
    try { W.Store.set(BOARD_KEY, { b: b }); } catch (e) {}
  }
  function onBoard(p) {
    var hit = null;
    for (var i = 0; i < sim.board.length; i++) {
      var it = sim.board[i];
      if (Math.sqrt((it.x - p.x) * (it.x - p.x) + (it.y - p.y) * (it.y - p.y)) < 56) hit = it;
    }
    return hit;
  }
  function stick(p) {
    var free = owned().filter(function (n) {
      for (var i = 0; i < sim.board.length; i++) if (sim.board[i].n === n) return false;
      return true;
    });
    if (!free.length) {                                             // the album has no more to give
      ring(p.x, p.y, 90, "#ffffff");
      snd("deny", 0.35);
      return;
    }
    sim.board.push({ n: free[0], x: clamp(p.x, 50, FW - 50), y: clamp(p.y, sim.lid + 50, FH - 50), a: rnd(-0.35, 0.35), pop: 0.2 });
    pic(sticker(free[0]));
    store();
    ring(p.x, p.y, 170);
    snd("tap", 0.45, 0.8);
    shiver(p.x, p.y, 150, 180);          // slapped on: what stands close feels it
  }
  function peel(it, quiet) {
    sim.loose.push(leaf("sticker", sticker(it.n), it.x, it.y, 112, { rot: it.a, slip: 0.22, gx: rnd(-200, 200) }));
    if (!quiet) {
      sim.board = sim.board.filter(function (o) { return o !== it; });
      store();
    }
    snd("tick", 0.4, 1.5);
  }

  /* ── 8. peek-a-boo ────────────────────────────────────────────────────── */

  /* One of the player's stickers looks out from behind a button. Tapped, it
     ducks and the button flinches; left alone, it goes back down by itself;
     either way it is behind another one next. */
  function peekSpot() {
    var list = sim.mine || [];
    if (!list.length || !sim.cols.length) return null;
    for (var tries = 0; tries < 10; tries++) {
      var c = sim.cols[Math.floor(rnd(0, sim.cols.length))];
      if (!c || c.top || c.h < 70 || c.w < 90) continue;
      /* no wider than what hides it; behind a round one, only its middle does */
      var size = Math.min(104, c.h - 6, (c.round ? c.w * 0.5 : c.w) - 8), half = c.round ? 0 : (c.w - size) / 2 - 4;
      var x = c.x + c.w / 2 + rnd(-half, half), eye = { x: x, y: c.y - size * 0.3, r: size * 0.4 };
      if (eye.y < sim.lid + 60 || inChar(eye)) continue;
      var blocked = false;
      for (var i = 0; i < sim.cols.length; i++) if (sim.cols[i] !== c && touch(eye, sim.cols[i])) { blocked = true; break; }
      if (blocked) continue;
      var n = list[Math.floor(rnd(0, list.length))];
      pic(sticker(n));
      return { el: c.el, fx: (x - c.x) / c.w, size: size, n: n, u: 0, state: "out", t: rnd(2.6, 4.4), ph: rnd(0, TAU) };
    }
    return null;
  }
  function peekAt() {
    var k = sim.peek, c = null;
    if (!k) return null;
    for (var i = 0; i < sim.cols.length; i++) if (sim.cols[i].el === k.el && !sim.cols[i].top) { c = sim.cols[i]; break; }
    if (!c) return null;
    var y0 = c.y + (c.round ? c.h / 2 : k.size * 0.5);              // all of it behind its button
    return { x: c.x + c.w * k.fx, y: y0 + (c.y - k.size * 0.24 - y0) * k.u, c: c };
  }
  function peekStep(dt) {
    if (!ON.peek) { sim.peek = null; return; }
    var k = sim.peek;
    if (!k) {
      sim.peekT -= dt;
      if (sim.peekT > 0) return;
      sim.peek = peekSpot();
      sim.peekT = sim.peek ? 0 : 1;
      return;
    }
    k.t -= dt;
    if (k.state === "out" && k.t <= 0) k.state = "duck";
    k.u += ((k.state === "out" ? 1 : 0) - k.u) * Math.min(1, dt * (k.state === "out" ? 7 : 14));
    if (k.state === "duck" && k.u < 0.03) { sim.peek = null; sim.peekT = k.caught ? 0.7 : rnd(1.4, 3.2); }
    else if (!peekAt()) { sim.peek = null; sim.peekT = 1; }         // its button is gone
  }
  function peekHit(p) {
    var k = sim.peek, at = k && k.state === "out" && k.u > 0.5 && peekAt();
    if (!at || Math.sqrt((at.x - p.x) * (at.x - p.x) + (at.y - p.y) * (at.y - p.y)) > k.size * 0.62 || p.y > at.c.y) return false;
    k.state = "duck"; k.caught = true;
    spark(at.x, at.y - 10, 8);
    nudge(k.el, ["translateY(0)", "translateY(-12px)", "translateY(0)", "translateY(-4px)", "translateY(0)"], 380);
    snd("tick", 0.45, 1.7);
    return true;
  }

  /* ── 9. the character: poked, sulking, asleep ─────────────────────────── */

  function charImg() { return box ? box.querySelector(".cz-char img") : null; }
  function charBox() {
    var im = charImg();
    if (!im || !im.naturalWidth) return null;
    var r = rectOf(im), s = Math.min(r.w / im.naturalWidth, r.h / im.naturalHeight);
    var pw = im.naturalWidth * s, ph = im.naturalHeight * s;        // the picture inside its box: contained, on its feet
    return { x: r.x + (r.w - pw) / 2, y: r.y + r.h - ph, w: pw, h: ph };
  }
  function inChar(p) {
    var b = charBox();
    return !!b && p.x > b.x + b.w * 0.1 && p.x < b.x + b.w * 0.9 && p.y > b.y + b.h * 0.04 && p.y < b.y + b.h;
  }
  /* what the character wears now: its face, and the z's over a sleeper. A
     sleeper takes the sad picture's pose and goes DARK — that pose's own
     shadow, so nothing is drawn for it and no face has to pass for a
     sleeper's. */
  function mood() {
    var im = charImg(), host = im && im.parentNode;
    if (!host) return;
    /* sulking or asleep, it is the SAD picture: the one of the three moods
       that is at rest, where a grin under the z's read as a pose */
    var src = ((sim.sulk > 0 || sim.asleep) && art("characterSad")) || art("characterHappy");
    if (src && im.getAttribute("src") !== src) im.setAttribute("src", src);
    host.classList.toggle("cz-toy-sleep", !!sim.asleep);
    var z = host.querySelector(".cz-toy-zzz");
    if (!sim.asleep && z) host.removeChild(z);
    if (sim.asleep && !z) {
      host.insertAdjacentHTML("beforeend", '<span class="cz-toy-zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>');
      /* over the sleeper's head, wherever the column stood it */
      var cb = charBox(), hr = rectOf(host), zz = host.lastChild;
      if (cb) { zz.style.left = Math.round(cb.x + cb.w * 0.74 - hr.x) + "px"; zz.style.top = Math.round(cb.y + cb.h * 0.08 - hr.y) + "px"; }
    }
  }
  function poke() {
    var im = charImg(), now = performance.now();
    if (!im) return;
    if (sim.asleep) {                                               // woken: a start, and the light back on
      sim.asleep = false; sim.sulk = 0; mood();
      nudge(im, ["translateY(0)", "translateY(-70px)", "translateY(0)", "translateY(-18px)", "translateY(0)"], 620);
      snd("tap", 0.45, 1.5);
      return;
    }
    sim.pokes = sim.pokes.filter(function (t) { return now - t < 2500; });
    sim.pokes.push(now);
    if (sim.pokes.length >= 5) {                                    // five in a row: it has had enough
      sim.pokes = []; sim.sulk = 3; mood();
      nudge(im, ["rotate(0deg)", "rotate(-5deg)", "rotate(5deg)", "rotate(-3deg)", "rotate(0deg)"], 520);
      snd("deny", 0.45);
      return;
    }
    nudge(im, ["scale(1, 1)", "scale(1.12, .86)", "scale(.94, 1.08)", "scale(1, 1)"], 380);
    snd("tap", 0.4, 0.9 + sim.pokes.length * 0.12);
  }

  /* ── 10. the pointer. A press on a door is not ours. ──────────────────── */

  function at(e) {
    metrics();
    return { x: (e.clientX - FX) * FK, y: (e.clientY - FY) * FK };
  }
  function under(p, pad) {
    var hit = null;
    for (var i = 0; i < sim.bodies.length; i++) {
      var b = sim.bodies[i];
      if (!(b.dead > 0) && Math.sqrt((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y)) < b.r + pad) hit = b;
    }
    return hit;
  }
  function down(e) {
    if (!live() || MODAL.count() || sim.ptr) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest && e.target.closest(".czb")) return;
    var p = at(e), mode = sim.mode;
    if (peekHit(p)) return;
    if (ON.poke && inChar(p)) { poke(); return; }
    sim.ptr = { id: e.pointerId, x: p.x, y: p.y, moved: 0, t: performance.now(), held: 0 };
    try { box.setPointerCapture(e.pointerId); } catch (err) {}
    gust(p);
    if (mode === "none") return;
    if (mode === "board") {
      var it = onBoard(p);
      if (it) {
        sim.board.splice(sim.board.indexOf(it), 1); sim.board.push(it);
        sim.hold = { it: it, dx: it.x - p.x, dy: it.y - p.y };
      } else stick(p);
      return;
    }
    var b = under(p, 16);
    if (mode === "bubbles") { if (b) pop(b); return; }
    if (b) sim.grab = { b: b, vx: 0, vy: 0 };
    else blast(p);
  }
  function move(e) {
    var q = sim.ptr;
    if (!q || q.id !== e.pointerId) return;
    var p = at(e), now = performance.now(), dt = Math.max(0.004, (now - q.t) / 1000), g = sim.grab;
    q.moved += Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
    if (sim.hold) {
      sim.hold.it.x = clamp(p.x + sim.hold.dx, 50, FW - 50);
      sim.hold.it.y = clamp(p.y + sim.hold.dy, sim.lid + 50, FH - 50);
    } else if (g) {
      g.vx += ((p.x - q.x) / dt - g.vx) * 0.5; g.vy += ((p.y - q.y) / dt - g.vy) * 0.5;
      g.b.x = clamp(p.x, g.b.r, FW - g.b.r); g.b.y = clamp(p.y, g.b.r, FH - g.b.r);
    } else {
      if (sim.mode === "bubbles") { var b = under(p, 6); if (b) pop(b); }
      if (ON.trail) trail(p);
    }
    q.x = p.x; q.y = p.y; q.t = now;
  }
  function up(e) {
    var q = sim.ptr, g = sim.grab, hold = sim.hold, i, b, dx, dy, d;
    if (!q || q.id !== e.pointerId) return;
    sim.ptr = sim.grab = sim.hold = null;
    if (hold) {                                                     // a tap peels it off, a drag left it there
      if (q.moved < 10) peel(hold.it); else { store(); snd("tap", 0.3, 0.8); }
      return;
    }
    if (q.drawn) for (i = 0; i < sim.bodies.length; i++) {          // let go of: they scatter
      b = sim.bodies[i]; dx = b.x - q.x; dy = b.y - q.y; d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d < 260) { b.vx += dx / d * 520; b.vy += dy / d * 520; }
    }
    if (!g) return;
    b = g.b;
    if (q.moved < 10) {                                             // a tap on it: another way, fast
      var a = rnd(0, TAU), pit = sim.mode === "pit", v = sim.mode === "orbit" ? 1500 : 620;
      b.vx = pit ? rnd(-380, 380) : Math.cos(a) * v;
      b.vy = pit ? -rnd(900, 1300) : Math.sin(a) * v;
      spark(b.x, b.y, 6);
      pling();
    } else {                                                        // a drag: thrown as it was moving
      var s = Math.sqrt(g.vx * g.vx + g.vy * g.vy), k = s > 1900 ? 1900 / s : 1;
      b.vx = g.vx * k; b.vy = g.vy * k;
    }
  }
  /* THE TWO CHIPS OF THE WALLET, on the home only: a tap lets one out instead
     of opening the shop or the album, which each have a button down there.
     The "+" is not this one's: it stays the short way to the shop. Caught on
     the way DOWN, so the chip's own listener never hears it. */
  function onChip(e) {
    if (!ON.wallet || !live() || MODAL.count()) return;
    var t = e.target;
    if (!t.closest || t.closest(".cz-plus")) return;
    var chip = t.closest(".mt-band.full .mt-chip.coins, .mt-band.full .cz-tk");
    if (!chip) return;
    var kind = chip.classList.contains("coins") ? "coin" : "ticket";
    if (!picOf(kind) || !shellArt(kind)) return;                    // nothing to draw: the chip stays a door
    e.stopPropagation(); e.preventDefault();
    spend(kind);
  }

  /* ── 11. one step ─────────────────────────────────────────────────────── */

  function hero() {
    var h = charBox(), el = box.querySelector(".czb-play"), c = null;
    if (!h && el) for (var i = 0; i < sim.cols.length; i++) if (sim.cols[i].el === el) c = sim.cols[i];
    if (h) return { x: h.x + h.w / 2, y: h.y + h.h * 0.52, r: clamp(Math.max(h.w, h.h) * 0.36, 150, 196) };
    return c ? { x: c.x + c.w / 2, y: c.y + c.h / 2, r: 176 } : { x: FW / 2, y: FH * 0.5, r: 176 };
  }
  function shove(q, bs) {                                           // a finger held down is one more disc, and it shoves
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], dx = b.x - q.x, dy = b.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001, pen = b.r + 44 - d;
      if (pen > 0) { b.x += dx / d * pen; b.y += dy / d * pen; b.vx += dx / d * 500; b.vy += dy / d * 500; }
    }
  }
  function step(dt) {
    var mode = sim.mode, bs = sim.bodies, q = sim.ptr, i, b, s, dx, dy, d, f, k;
    sim.t += dt; sim.idle += dt; sim.calm += dt;
    sim.colT -= dt;
    if (sim.colT <= 0) { sim.cols = colliders(); sim.hero = hero(); sim.colT = 0.5; }

    /* THE COLLECTION WALKS IN: what was just won at once, the rest of it one
       at a time while the home is being looked at */
    if (mode === "board" || mode === "none") {
      if (sim.fresh.length) { sim.pool = sim.pool.concat(sim.fresh); sim.fresh = []; }
    } else {
      while (sim.fresh.length) arrive(sim.fresh.shift(), true);
      /* one more for every EVERY seconds nobody touches the screen */
      if (sim.pool.length && bs.length < MAX && sim.calm >= EVERY) {
        arrive(sim.pool.shift(), false);
        sim.calm = 0;
      }
    }

    /* a finger held down draws them in: pulled toward it and around it, the
       shove below keeping them off the finger itself */
    if (q) q.held += dt;
    if (ON.magnet && q && !sim.grab && q.held > 0.3 && (mode === "bounce" || mode === "pit" || mode === "orbit")) {
      q.drawn = true;
      for (i = 0; i < bs.length; i++) {
        b = bs[i]; dx = q.x - b.x; dy = q.y - b.y; d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        if (d > 460) continue;
        f = (1 - d / 460) * dt; k = mode === "orbit" ? 9000 : 3400;
        b.vx += (dx / d * k - dy / d * 1500) * f; b.vy += (dy / d * k + dx / d * 1500) * f;
        b.vx *= 1 - Math.min(1, dt * 1.5); b.vy *= 1 - Math.min(1, dt * 1.5);
      }
    }
    if (sim.grab) {
      sim.grab.vx *= 1 - Math.min(1, dt * 8); sim.grab.vy *= 1 - Math.min(1, dt * 8);
      sim.grab.b.vx = sim.grab.b.vy = 0;
    }

    if (mode === "orbit") {
      /* the collection turns around the character (around Play where there
         is none): three rings, every other one the other way. Each object is
         on a spring to its place on its ring, so one that is knocked or
         thrown off comes back to it. */
      var c = sim.hero, per = Math.max(1, Math.ceil(bs.length / 3));
      for (i = 0; i < bs.length; i++) {
        b = bs[i];
        if (sim.grab && sim.grab.b === b) continue;
        var rg = i % 3, th = sim.t * (rg % 2 ? -1 : 1) * (0.62 - rg * 0.12) + Math.floor(i / 3) / per * TAU + rg * 0.9;
        var tx = c.x + Math.cos(th) * (c.r + rg * 70), ty = c.y + Math.sin(th) * (c.r + rg * 70);
        b.vx += ((tx - b.x) * 16 - b.vx * 4.4) * dt; b.vy += ((ty - b.y) * 16 - b.vy * 4.4) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.a += (b.va * 0.6 + Math.sqrt(b.vx * b.vx + b.vy * b.vy) * 0.004) * dt;
      }
      if (q && !sim.grab) shove(q, bs);
      pairs(bs, 0.3);
    } else if (mode === "bounce" || mode === "pit") {
      var pit = mode === "pit", e = pit ? 0.42 : 1, quiet = pit ? 170 : 60;
      for (i = 0; i < bs.length; i++) {
        b = bs[i];
        if (sim.grab && sim.grab.b === b) continue;
        if (pit) {
          b.vx *= 1 - 0.25 * dt; b.vy = (b.vy + 2000 * dt) * (1 - 0.25 * dt);
        } else {
          /* a bouncer always comes back to its cruising speed */
          s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          if (s < 1) { var a = rnd(0, TAU); b.vx = Math.cos(a) * CRUISE; b.vy = Math.sin(a) * CRUISE; s = CRUISE; }
          k = 1 + (CRUISE - s) / s * Math.min(1, dt * 1.6);
          b.vx *= k; b.vy *= k;
        }
        s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (s > 2000) { b.vx *= 2000 / s; b.vy *= 2000 / s; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.a += (pit ? b.vx / b.r : b.va) * dt;
      }
      if (q && !sim.grab) shove(q, bs);
      for (var it = 0; it < (pit ? 3 : 1); it++) {
        pairs(bs, pit ? 0.2 : 1);
        for (i = 0; i < bs.length; i++) { walls(bs[i], e); lid(bs[i], e, quiet); bump(bs[i], e, quiet); }
      }
    } else if (mode === "bubbles") {
      for (i = 0; i < bs.length; i++) {
        b = bs[i];
        if (b.dead > 0) {                                           // popped: back from under the frame
          b.dead -= dt;
          if (b.dead <= 0) { b.x = rnd(60, FW - 60); b.y = FH + b.r + 10; }
          continue;
        }
        b.y -= b.rise * dt;
        b.x = clamp(b.x + Math.sin(sim.t * b.f + b.ph) * 26 * dt, b.r, FW - b.r);
        b.a = Math.sin(sim.t * b.f * 0.7 + b.ph) * 0.25;
        if (b.y < -b.r - 10) { b.y = FH + b.r + 10; b.x = rnd(60, FW - 60); }
      }
    }

    /* what is out of the wallet: a coin bounces 1.5 s and goes home, a sheet
       of paper takes its time */
    var back = false;
    for (i = 0; i < sim.loose.length; i++) {
      var o = sim.loose[i];
      if (o.kind !== "coin") leafStep(o, dt);
      else {
        o.t += dt;
        if (o.t < 1.5) {
          o.vy += 2200 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
          walls(o, 0.6); bump(o, 0.6, 140);
        } else {
          if (o.sx == null) { o.sx = o.x; o.sy = o.y; }
          var u = Math.min(1, (o.t - 1.5) / 0.35), ku = u * u * (3 - 2 * u);
          o.x = o.sx + (o.hx - o.sx) * ku; o.y = o.sy + (o.hy - o.sy) * ku;
          if (u >= 1) home(o);
        }
      }
      if (o.done) back = true;
    }
    if (back) {
      sim.loose = sim.loose.filter(function (o2) { return !o2.done; });
      wallet();
    }

    for (i = 0; i < sim.board.length; i++) if (sim.board[i].pop > 0) sim.board[i].pop -= dt;
    for (i = 0; i < bs.length; i++) if (bs[i].glow > 0) bs[i].glow -= dt;
    peekStep(dt);

    for (i = 0; i < sim.parts.length; i++) {
      var p = sim.parts[i];
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    sim.parts = sim.parts.filter(function (p2) { return p2.life > 0; }).slice(-400);

    /* nobody has touched anything: the character dozes off, Play fidgets */
    if (sim.sulk > 0) { sim.sulk -= dt; if (sim.sulk <= 0) mood(); }
    if (ON.poke && !sim.asleep && sim.idle > SLEEP && charImg()) { sim.asleep = true; mood(); }
    if (ON.hop && sim.idle > 6 && sim.t > sim.hopAt) {
      sim.hopAt = sim.t + 3.2;
      var play = box.querySelector(".czb-play"), pc = null;
      for (i = 0; i < sim.cols.length; i++) if (sim.cols[i].el === play) pc = sim.cols[i];
      if (pc) {
        nudge(play, ["translateY(0)", "translateY(-30px)", "translateY(0)", "translateY(-11px)", "translateY(0)"], 620);
        /* …and what stands too close is sent off */
        if (mode === "bounce" || mode === "pit" || mode === "orbit") for (i = 0; i < bs.length; i++) {
          b = bs[i]; dx = b.x - (pc.x + pc.w / 2); dy = b.y - (pc.y + pc.h / 2); d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (d < pc.w / 2 + 110) { b.vx += dx / d * 420; b.vy += dy / d * 420 - (mode === "pit" ? 300 : 0); }
        }
      }
    }
  }

  /* ── 12. the picture ──────────────────────────────────────────────────── */

  function sheet(c, src, x, y, size, rot, sx, sy) {
    var im = pic(src);
    if (!ready(im)) return;
    var s = size / Math.max(im.naturalWidth, im.naturalHeight);
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy);
    c.drawImage(im, -im.naturalWidth * s / 2, -im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s);
    c.restore();
  }
  function body(c, b, bubble) {
    if (bubble) {
      c.fillStyle = "rgba(255,255,255,.1)"; c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 3;
      c.beginPath(); c.arc(b.x, b.y, b.r * 1.25, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.arc(b.x, b.y, b.r * 0.98, -2.5, -1.6); c.stroke();
    }
    sheet(c, b.src, b.x, b.y, b.r * (bubble ? 0.72 : 1) * 2.5, b.a, 1, 1);
  }
  function draw() {
    var c = ctx, mode = sim.mode, i, p;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, FW, FH);
    for (i = 0; i < sim.parts.length; i++) {
      p = sim.parts[i];
      if (!p.ring) continue;
      c.globalAlpha = p.life / p.max * 0.55; c.strokeStyle = p.c; c.lineWidth = 5;
      c.beginPath(); c.arc(p.x, p.y, p.size * (1 - p.life / p.max), 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    /* the one peeking: under everything, so its button hides its feet */
    var pk = sim.peek && peekAt();
    if (pk) sheet(c, sticker(sim.peek.n), pk.x, pk.y, sim.peek.size, Math.sin(sim.t * 3 + sim.peek.ph) * 0.12 * sim.peek.u, 1, 1);
    if (mode === "board") {
      for (i = 0; i < sim.board.length; i++) {
        var it = sim.board[i];
        var k = it.pop > 0 ? 1 + (it.pop / 0.2) * 0.55 : sim.hold && sim.hold.it === it ? 1.1 : 1;     // slapped on from above
        sheet(c, sticker(it.n), it.x, it.y, 112 * k, it.a, 1, 1);
      }
    } else if (mode !== "none") {
      /* the finger that draws them in */
      if (sim.ptr && sim.ptr.drawn) {
        c.globalAlpha = 0.35 + 0.2 * Math.sin(sim.t * 9); c.strokeStyle = "#ffffff"; c.lineWidth = 4; c.setLineDash([10, 12]);
        c.beginPath(); c.arc(sim.ptr.x, sim.ptr.y, 58, sim.t * 2, sim.t * 2 + TAU); c.stroke();
        c.setLineDash([]); c.globalAlpha = 1;
      }
      for (i = 0; i < sim.bodies.length; i++) {
        var b = sim.bodies[i];
        if (b.dead > 0) continue;
        if (b.glow > 0) {                                           // just won: it arrives lit
          c.globalAlpha = Math.min(1, b.glow) * 0.8; c.strokeStyle = "#ffe066"; c.lineWidth = 6;
          c.beginPath(); c.arc(b.x, b.y, b.r * 1.5 + Math.sin(sim.t * 10) * 5, 0, TAU); c.stroke();
          c.globalAlpha = 1;
        }
        body(c, b, mode === "bubbles");
      }
    }
    for (i = 0; i < sim.parts.length; i++) {
      p = sim.parts[i];
      if (p.ring) continue;
      c.globalAlpha = p.life / p.max; c.fillStyle = p.c;
      c.beginPath(); c.arc(p.x, p.y, p.size * p.life / p.max, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;

    /* WHAT IS OUT of the wallet or off the board flies IN FRONT of everything
       but a card — on a canvas of its own, over the top bar, that is only up
       while something is in the air */
    if (!sim.loose.length) { if (!fcv.hidden) { fcv.hidden = true; } return; }
    fcv.hidden = false;
    var fc = fctx, coin = pic(shellArt("coin"));
    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.clearRect(0, 0, FW, FH);
    for (i = 0; i < sim.loose.length; i++) {
      var q = sim.loose[i];
      if (q.kind !== "coin") { sheet(fc, q.src, q.x, q.y, q.size, q.rot, 1, Math.max(0.24, q.flip)); continue; }
      if (!ready(coin)) continue;
      var sx = Math.cos(q.t * 16);                                  // a coin turning on itself
      fc.save(); fc.translate(q.x, q.y); fc.scale(Math.abs(sx) < 0.12 ? 0.12 : sx, 1);
      fc.drawImage(coin, -30, -30, 60, 60);
      fc.restore();
    }
  }

  /* ── 13. the loop: it turns only while the home is the screen ─────────── */

  function live() {
    return !!box && VW.top() === "village" && box.classList.contains("on");
  }
  function tick(now) {
    if (!live()) { running = false; return; }
    var dt = clamp((now - then) / 1000, 0, 0.033);                  // a first frame can be stamped before the wake
    then = now;
    /* a card over the home: everything holds, and nothing stays out */
    if (MODAL.count()) { if (settle()) draw(); }
    else { step(dt); draw(); }
    requestAnimationFrame(tick);
  }
  function wake() {
    if (running || !live()) return;
    running = true; then = performance.now();
    requestAnimationFrame(tick);
  }
  /* the stack moved, or the round's state did */
  function sync() {
    if (live()) { if (!running) show(); return; }
    settle();
    if (fcv) fcv.hidden = true;
  }

  /* ── 14. onto the home ────────────────────────────────────────────────── */

  function canvas(cls, host) {
    var n = document.createElement("canvas");
    n.className = cls; n.setAttribute("aria-hidden", "true");
    host.appendChild(n);
    return n;
  }
  /* menu.js calls it once the home is built */
  function mount(node) {
    if (!node || node === box) return;
    box = node;
    cv = canvas("cz-toy-cv", box); ctx = cv.getContext("2d");
    if (!fcv) {
      fcv = canvas("cz-toy-cv cz-toy-front", $("frame")); fctx = fcv.getContext("2d");
      fcv.hidden = true;
      /* any press in the frame is somebody there: the sleeper's clock, Play's */
      $("frame").addEventListener("pointerdown", function () { sim.idle = 0; sim.calm = 0; }, true);
      var hud = $("web-hud");
      if (hud && CZ.metaed()) hud.addEventListener("click", onChip, true);
    }
    box.addEventListener("pointerdown", down);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);

    var cs = getComputedStyle($("frame")), a = cs.getPropertyValue("--accent"), g = cs.getPropertyValue("--gold");
    if (a && a.replace(/\s/g, "")) tints[0] = a.replace(/\s/g, "");
    if (g && g.replace(/\s/g, "")) tints[1] = g.replace(/\s/g, "");
    pic(shellArt("coin")); pic(shellArt("ticket"));
    pic(art("characterSad"));

    metrics(); fit();
    sim.board = load();
  }
  /* …and every time it is come to: today's toy, on what the album holds now */
  function show() {
    if (!box) return;
    metrics(); fit();
    sim.colT = 0; sim.idle = 0; sim.calm = 0;
    collect();
    sim.mine = owned();
    /* every visit opens on ONE again: what was out goes back to the front of
       the queue, and walks in again while the player stays */
    if (sim.mode !== "board" && sim.mode !== "none") {
      var back = [];
      for (var i = 0; i < sim.bodies.length; i++) back.push(sim.bodies[i].n);
      sim.pool = back.concat(sim.pool);
      sim.bodies = [];
      sim.mode = null;
    }
    setMode(pick());
    mood();
    wake();
  }

  CZ.onMount(function () {
    VW.onChange(sync);
    W.onState(sync);
    if (CZ.metaed()) MT.onChange(function () {
      /* the wallet moved for real, or the album did */
      settle();
      if (!box) return;
      collect();
      sim.mine = owned();
    });
    if (W.Dev) {
      W.Dev.onChange(function () { if (live()) setMode(pick()); });
      W.Dev.entry({ group: "Front", label: "Menu toy, the next one", sub: "Bouncers, ball pit, bubbles, orbit, board — then back to the day's own",
        run: function () {
          var i = TOYS.indexOf(sim.pin || sim.mode);
          sim.pin = sim.pin && i === TOYS.length - 1 ? null : TOYS[(i + 1) % TOYS.length];
          VW.home();
          if (live()) setMode(pick());
        } });
      W.Dev.entry({ group: "Front", label: "Menu toy, shake", sub: "Everything jumps, every bubble bursts, the board comes unstuck",
        run: function () { VW.home(); setTimeout(quake, 400); } });
    }
  });

  /* What the rest of the package may ask: the home mounts and shows it, the
     top bar subtracts what is out of the ticket chip. `state` is for a tool. */
  CZ.toyOut = outOf;
  CZ.toy = {
    mount: mount, show: show, quake: quake,
    ofDay: toyOfDay,
    pin: function (m) { sim.pin = known(m) ? m : null; if (live()) setMode(pick()); },
    state: function () {
      return {
        mode: sim.mode, bodies: sim.bodies.length, pool: sim.pool.length, fresh: sim.fresh.length,
        loose: sim.loose.length, board: sim.board.length, asleep: sim.asleep, sulk: sim.sulk > 0,
        peek: !!sim.peek, t: sim.t, idle: sim.idle, running: running
      };
    }
  };
})();
