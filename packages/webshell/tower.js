/*
  webshell — the TOWER: what the coins and the tickets are for once the
  machine and the gallery have nothing left to give, and the one thing of this
  layer with no end.

  Loaded only by `node tools/build/build.mjs --target=web`, after
  packages/webshell/meta.js (whose wallet it spends and whose save it writes
  in) and before album.js, which gives it the album's third page. Every game
  of the meta layer has it: the builder sets `web.meta.tower` wherever the
  game's art is published (assets/image/tower/<slug>/, tools/lab/
  tower-art.mjs). Inert for a game with no such art, and for one whose
  manifest says `"tower": false`.

    THE FORGE        the player LOADS it — coins, a ticket, as many times as
                     its gauge has room for — and then STARTS it, and it
                     throws ONE brick out of its mouth: rough (it leans, it
                     bellies, it has lost its corners), cut, polished (flat,
                     the one that stacks) — and now and then a slippery one.
                     The more it was fed, the better the brick is likely to
                     be, and THE GAUGE says so: a dial from red to green
                     whose needle climbs with the load and never holds still,
                     because it reads a chance and not a promise. What is in
                     the forge is paid for when it goes in, and kept in the
                     save until the forge is started.
    THE BASKET       where a forged brick lands and where a fallen one goes
                     back: a brick is never lost.
    THE TOWER        stacked BY HAND on the plinth, with a finger or the
                     mouse: a brick held by its centre keeps its angle, a
                     brick held by a corner hangs from it, and any brick of
                     the tower is taken the same way. Nothing glues it: the
                     height that counts is the one that holds still, and the
                     record is kept when it falls.
    FULL SCREEN      the stage — the tower and its basket — lifted out of the
                     sheet and over the whole frame, as a card of the shell
                     with no plate: the cross in the corner and ESCAPE put it
                     back. The forge stays in the sheet.

  The physics is a small rigid-body solver of its own (convex polygons,
  sequential impulses, warm started), tried in prototype/forge-tower.html and
  dressed in lab/forge-tower.html. A brick's polygon is read off its own
  picture (lab/forge-tower/cut-bricks.mjs), so what is seen is what stacks.

  THE STATE is one field of the meta save, `tw` (meta.js, `tower` /
  `setTower`): the basket, the tower as it stood the last time it was still,
  the record, how many bricks were forged and what the forge is loaded with.
  It is written when the tower comes to rest, never while a brick is in the
  hand, so closing the game in the middle of a gesture puts the brick back
  where it was taken.

  ES5-ish, same WebViews as the rest.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  var MT = window.__META__;
  var MD = window.__MODAL__;
  var OFF = { active: function () { return false; } };
  if (!W || !MT || !MT.active()) { window.__TOWER__ = OFF; return; }

  var CONFIG = W.CONFIG || {};
  var SPEC = CONFIG.web && CONFIG.web.meta && CONFIG.web.meta.tower;
  var ART = CONFIG.towerArt || null;
  if (!SPEC || !ART || !ART.geo) { window.__TOWER__ = OFF; return; }
  if (typeof SPEC !== "object") SPEC = {};
  var GEO = ART.geo;

  /* ── 0. strings ───────────────────────────────────────────────────────── */

  var STRINGS = {
    en: {
      tab: "Tower", title: "Tower", height: "Height", record: "Record", basket: "Basket",
      forge: "Forge", tickets: "Tickets",
      insertCoins: "Insert coins", insertTicket: "Insert a ticket", gauge: "Brick quality",
      feed: "Feed the forge, then start it",
      carry: "Carry a brick onto the plinth",
      whole: "View the whole tower", close: "Close up", full: "Full screen",
      prev: "Previous bricks", next: "Next bricks",
      rough: "Rough brick", cut: "Cut brick", polished: "Polished brick", slippery: "Slippery brick"
    },
    fr: {
      tab: "Tour", title: "Tour", height: "Hauteur", record: "Record", basket: "Panier",
      forge: "Forger", tickets: "Tickets",
      insertCoins: "Insérer des pièces", insertTicket: "Insérer un ticket", gauge: "Qualité de la brique",
      feed: "Alimente la forge, puis lance-la",
      carry: "Porte une brique sur le socle",
      whole: "Voir toute la tour", close: "Vue rapprochée", full: "Plein écran",
      prev: "Briques précédentes", next: "Briques suivantes",
      rough: "Brique brute", cut: "Brique taillée", polished: "Brique polie", slippery: "Brique glissante"
    }
  };
  var LANG = "en", T = STRINGS.en;

  /* ── 1. the tuning ────────────────────────────────────────────────────── */

  function opt(key, dflt) { return SPEC[key] != null ? SPEC[key] : dflt; }
  /* One insertion of coins costs this many reference rounds at the player's
     own level — the unit every price of this layer is derived from
     (tools/lib/economy.mjs), so it is the same effort at level 2 and at 12. */
  var COIN_ROUNDS = opt("coinRounds", 1);
  /* THE LOAD, IN POINTS: an insertion of coins is one, and the forge holds
     FULL_PTS — past that the gauge is green to the end and nothing more goes
     in. MID_PTS is the load the middle row of the odds is read at. */
  var FULL_PTS = Math.max(2, opt("full", 8));
  var MID_PTS = Math.max(1, Math.min(FULL_PTS, opt("mid", 4)));
  /* What comes out, in percent: rough, cut, polished — for the least load
     (one insertion of coins), for half a forge, and for a full one. Any load
     in between is read off the line through those three. No figure is shown
     to the player: the gauge is all they get. */
  var ODDS = { low: opt("coinOdds", [55, 35, 10]), mid: opt("midOdds", [10, 40, 50]), full: opt("fullOdds", [0, 15, 85]) };
  /* ...and how often a rough or a cut one comes out slippery instead. */
  var SLIP = opt("slip", [25, 10, 0]);

  var TIERS = ["rough", "cut", "polished"];
  var FRICTION = { rough: 0.8, cut: 0.75, polished: 0.7, slippery: 0.12 };
  var GRAVITY = 1800, SUBSTEPS = 4, ITER = 10, SLOP = 0.6, BETA = 0.2, ANG_DAMP = 0.6;
  var BRICK_W = 175;            // what the middle brick of the sheet measures in the world
  var PEDESTAL_W = 380;
  var GRAB_HZ = 6, GRAB_FORCE = 10, HELD_ANG_DAMP = 6;
  var CENTER_SNAP = 28, PICK_SLACK = 18, THROW_MAX = 900;
  var SETTLE_V = 6, SETTLE_W = 0.06, SETTLE_TIME = 0.6;
  var PX_PER_M = 100;
  var FORGE_S = 0.95, OUT_S = 0.5;        // the forge at work, then the brick on its way to the basket
  var TICK = 1 / 60;

  /* the stage's own measures, in design px. The basket is three slots wide
     beside the forge and four once it has the dock to itself (full screen). */
  var DOCK = 196, FORGE_BOX = 184, FORGE_MAXH = 206;
  var COLS = 3, ROWS = 2, SLOTS = COLS * ROWS, SLOT_H = 76, THUMB = 0.7;
  var GAUGE_W = 136, GAUGE_H = 80;
  var SKY_H = 7000, FALL = 0.35;

  function legible(v) {
    v = v < 20 ? Math.round(v) : Math.round(v / 5) * 5;
    return Math.max(1, v);
  }
  function price() { return legible(COIN_ROUNDS * MT.roundCoins() * MT.level()); }
  /* A TICKET IS WORTH AT THE FORGE WHAT ITS COINS ARE. It was a flat four
     points, and the shop sells a ticket for twenty reference rounds at level
     3 where an insertion of coins is one round at the player's own level: a
     ticket bought four points that twenty rounds of coins bought twenty of
     at level 3, and thirty at level 2 — the same gap in every game, since
     both prices come off the same round (tools/lib/economy.mjs). So the
     load a ticket brings is its price over the price of an insertion, read
     at the player's level like that price is: it fills the forge up to level
     7, and from there it is 60 / level points — 6 at level 10, 4 at level 15.
     Under level 8 it cannot bring more than a full forge, which is the most
     one brick takes: a ticket is then the dear way in, and the machine is
     where it belongs. `ticketWorth` pins a flat figure for one game.
     `tools/lab/sim-economy.mjs --tower` prints all of it for every game. */
  function ticketLoad(tickets) {
    var one = SPEC.ticketWorth != null ? Math.max(1, SPEC.ticketWorth) : MT.ticketPrice() / price();
    return Math.max(1, Math.min(FULL_PTS, one * (tickets == null ? 1 : tickets)));
  }
  function ticketPts() { return Math.round(ticketLoad(1)); }
  function metres(h) {
    var s = (h / PX_PER_M).toFixed(2);
    return (LANG === "fr" ? s.replace(".", ",") : s) + " m";
  }
  function mixHex(a, b, t) {
    var out = "#", i, x, y;
    for (i = 1; i < 7; i += 2) {
      x = parseInt(a.substr(i, 2), 16); y = parseInt(b.substr(i, 2), 16);
      out += ("0" + Math.round(x + (y - x) * t).toString(16)).slice(-2);
    }
    return out;
  }

  /* ── 2. the bricks of the sheet ───────────────────────────────────────── */

  /* Each brick's polygon, moved onto its own centroid and scaled to the
     world: the sheet's middle brick is BRICK_W wide, the others in proportion. */
  var BRICKS = (function () {
    var list = GEO.bricks, ws, widths = [], out = [], i, k;
    for (i = 0; i < list.length; i++) widths.push(list[i].w);
    widths.sort(function (a, b) { return a - b; });
    ws = BRICK_W / widths[widths.length >> 1];
    for (i = 0; i < list.length; i++) {
      var b = list[i], h = b.hull, a = 0, cx = 0, cy = 0, local = [];
      for (k = 0; k < h.length; k++) {
        var p = h[k], q = h[(k + 1) % h.length], c = p[0] * q[1] - p[1] * q[0];
        a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
      }
      cx /= 3 * a; cy /= 3 * a;
      for (k = 0; k < h.length; k++) local.push({ x: (h[k][0] - cx) * ws, y: (h[k][1] - cy) * ws });
      out.push({ i: i, tier: b.tier, w: b.w, h: b.h, cx: cx, cy: cy, ws: ws, local: local, src: ART[b.art] });
    }
    return out;
  })();
  var POOL = {};
  (function () {
    for (var i = 0; i < BRICKS.length; i++) (POOL[BRICKS[i].tier] = POOL[BRICKS[i].tier] || []).push(i);
  })();

  var pics = {};
  function pic(src) {
    if (!pics[src]) {
      pics[src] = new Image();
      pics[src].onload = function () { dirty = 4; };
      pics[src].src = src;
    }
    return pics[src];
  }

  /* one brick the player owns: a cut of the sheet, mirrored or not */
  function shapeOf(i, f) {
    var e = BRICKS[i], local = [], k;
    for (k = 0; k < e.local.length; k++) local.push({ x: f ? -e.local[k].x : e.local[k].x, y: e.local[k].y });
    return { e: e, i: i, f: f ? 1 : 0, born: -9, local: local };
  }

  /* HOW GOOD A LOAD IS, 0 to 1: nothing for the least there is (one insertion
     of coins), 1 for a full forge. It is what the gauge's needle stands on. */
  function quality(pts) {
    return Math.max(0, Math.min(1, (pts - 1) / (FULL_PTS - 1)));
  }
  function oddsAt(q) {
    var tq = (MID_PTS - 1) / (FULL_PTS - 1), a = ODDS.low, b = ODDS.full, u = q, out = [], i;
    if (tq > 0 && tq < 1) {
      if (q <= tq) { b = ODDS.mid; u = q / tq; }
      else { a = ODDS.mid; u = (q - tq) / (1 - tq); }
    }
    for (i = 0; i < 3; i++) out.push(a[i] + (b[i] - a[i]) * u);
    return out;
  }

  /* What the forge makes of its load: the tier is drawn, then the cut. */
  function roll(q) {
    var odds = oddsAt(q), r = Math.random() * (odds[0] + odds[1] + odds[2]);
    var tier = r < odds[0] ? 0 : r < odds[0] + odds[1] ? 1 : 2;
    var name = Math.random() * 100 < SLIP[tier] && POOL.slippery ? "slippery" : TIERS[tier];
    var pool = POOL[name] || POOL.cut || [0];
    return shapeOf(pool[Math.floor(Math.random() * pool.length)], Math.random() < 0.5);
  }

  /* ── 3. the physics ───────────────────────────────────────────────────── */

  var bodies = [], arbiters = {}, nextId = 1;
  var basket = [], page = 0, grab = null;
  var height = 0, rec = 0, forged = 0, settled = true, settleT = 0;
  var camY = 0, viewAll = false, clock = 0, job = null;
  /* what the forge holds and has not turned into a brick yet: insertions of
     coins, and tickets */
  var load = { c: 0, t: 0 };
  function points() { return load.c + load.t * ticketPts(); }
  var loaded = false, awake = false, dirty = 0, lastBorn = -9;

  function massOf(local) {
    var a = 0, cx = 0, cy = 0, inertia = 0, n = local.length, i, p, q, c;
    for (i = 0; i < n; i++) {
      p = local[i]; q = local[(i + 1) % n]; c = p.x * q.y - p.y * q.x;
      a += c; cx += (p.x + q.x) * c; cy += (p.y + q.y) * c;
    }
    cx /= 3 * a; cy /= 3 * a;
    for (i = 0; i < n; i++) { local[i].x -= cx; local[i].y -= cy; }
    for (i = 0; i < n; i++) {
      p = local[i]; q = local[(i + 1) % n]; c = Math.abs(p.x * q.y - p.y * q.x);
      inertia += c * (p.x * p.x + p.y * p.y + p.x * q.x + p.y * q.y + q.x * q.x + q.y * q.y);
    }
    return { m: Math.abs(a) / 2 * 0.001, i: inertia / 12 * 0.001 };
  }

  function makeBody(shape, x, y, a, fixed) {
    var local = [], k, mp, b;
    for (k = 0; k < shape.local.length; k++) local.push({ x: shape.local[k].x, y: shape.local[k].y });
    mp = massOf(local);
    b = {
      id: nextId++, x: x, y: y, a: a, vx: 0, vy: 0, w: 0, local: local, n: local.length, wv: [], wn: [],
      im: fixed ? 0 : 1 / mp.m, ii: fixed ? 0 : 1 / mp.i,
      fr: shape.e ? FRICTION[shape.e.tier] : 0.75,
      shape: shape, pedestal: false, ghost: false, minx: 0, maxx: 0, miny: 0, maxy: 0
    };
    for (k = 0; k < b.n; k++) { b.wv.push({ x: 0, y: 0 }); b.wn.push({ x: 0, y: 0 }); }
    place(b);
    return b;
  }

  /* world vertices, outward normals and the bounding box */
  function place(b) {
    var c = Math.cos(b.a), s = Math.sin(b.a), n = b.n, i, p, v;
    b.minx = b.miny = 1e9; b.maxx = b.maxy = -1e9;
    for (i = 0; i < n; i++) {
      p = b.local[i]; v = b.wv[i];
      v.x = b.x + c * p.x - s * p.y; v.y = b.y + s * p.x + c * p.y;
      if (v.x < b.minx) b.minx = v.x;
      if (v.x > b.maxx) b.maxx = v.x;
      if (v.y < b.miny) b.miny = v.y;
      if (v.y > b.maxy) b.maxy = v.y;
    }
    for (i = 0; i < n; i++) {
      var v1 = b.wv[i], v2 = b.wv[(i + 1) % n];
      var ex = v2.x - v1.x, ey = v2.y - v1.y, l = Math.sqrt(ex * ex + ey * ey) || 1;
      var nx = ey / l, ny = -ex / l;
      if (nx * (v1.x - b.x) + ny * (v1.y - b.y) < 0) { nx = -nx; ny = -ny; }
      b.wn[i].x = nx; b.wn[i].y = ny;
    }
  }

  function maxSep(A, B) {
    var best = -1e9, bi = 0, i, j, n, v, m, d;
    for (i = 0; i < A.n; i++) {
      n = A.wn[i]; v = A.wv[i]; m = 1e9;
      for (j = 0; j < B.n; j++) {
        d = n.x * (B.wv[j].x - v.x) + n.y * (B.wv[j].y - v.y);
        if (d < m) m = d;
      }
      if (m > best) { best = m; bi = i; }
    }
    return { sep: best, edge: bi };
  }

  /* contacts between A and B (SAT, then the incident edge clipped on the
     reference one); the normal points from A to B */
  function collide(A, B) {
    var sa = maxSep(A, B); if (sa.sep > 0) return null;
    var sb = maxSep(B, A); if (sb.sep > 0) return null;
    var ref = A, inc = B, e = sa.edge, flip = false;
    if (sb.sep > sa.sep + 0.5) { ref = B; inc = A; e = sb.edge; flip = true; }
    var n = ref.wn[e], v1 = ref.wv[e], v2 = ref.wv[(e + 1) % ref.n];
    var mi = 0, md = 1e9, i, d;
    for (i = 0; i < inc.n; i++) {
      d = inc.wn[i].x * n.x + inc.wn[i].y * n.y;
      if (d < md) { md = d; mi = i; }
    }
    var p1 = inc.wv[mi], p2 = inc.wv[(mi + 1) % inc.n];
    var tx = v2.x - v1.x, ty = v2.y - v1.y, tl = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= tl; ty /= tl;
    var lo = tx * v1.x + ty * v1.y, hi = tx * v2.x + ty * v2.y;
    var d1 = tx * p1.x + ty * p1.y, d2 = tx * p2.x + ty * p2.y;
    if ((d1 < lo && d2 < lo) || (d1 > hi && d2 > hi)) return null;
    var ends = [[p1.x, p1.y, d1], [p2.x, p2.y, d2]], out = [], k, u;
    for (k = 0; k < 2; k++) {
      var px = ends[k][0], py = ends[k][1], dk = ends[k][2];
      if (dk < lo || dk > hi) {
        u = ((dk < lo ? lo : hi) - d1) / ((d2 - d1) || 1e-9);
        px = p1.x + (p2.x - p1.x) * u; py = p1.y + (p2.y - p1.y) * u;
      }
      var sep = n.x * (px - v1.x) + n.y * (py - v1.y);
      if (sep <= 0) {
        out.push({ px: px, py: py, nx: flip ? -n.x : n.x, ny: flip ? -n.y : n.y, sep: sep,
                   id: (flip ? 100000 : 0) + e * 1000 + mi * 10 + k, Pn: 0, Pt: 0 });
      }
    }
    return out.length ? out : null;
  }

  /* the hold: a soft spring between the finger and a point of the brick */
  function grabPre(dt) {
    var g = grab, b = g.b, c = Math.cos(b.a), s = Math.sin(b.a);
    g.rx = c * g.lx - s * g.ly; g.ry = s * g.lx + c * g.ly;
    var m = 1 / b.im, om = 2 * Math.PI * GRAB_HZ, d = 2 * m * om, k = m * om * om;
    g.gamma = 1 / (dt * (d + dt * k));
    var beta = dt * k * g.gamma;
    var k11 = b.im + b.ii * g.ry * g.ry + g.gamma, k12 = -b.ii * g.rx * g.ry;
    var k22 = b.im + b.ii * g.rx * g.rx + g.gamma, det = k11 * k22 - k12 * k12;
    g.i11 = k22 / det; g.i12 = -k12 / det; g.i22 = k11 / det;
    g.cx = (b.x + g.rx - g.tx) * beta; g.cy = (b.y + g.ry - g.ty) * beta;
    g.max = GRAB_FORCE * m * GRAVITY * dt;
    b.w *= Math.max(0, 1 - HELD_ANG_DAMP * dt);
    b.vx += b.im * g.ix; b.vy += b.im * g.iy; b.w += b.ii * (g.rx * g.iy - g.ry * g.ix);
  }
  function grabSolve() {
    var g = grab, b = g.b;
    var bx = -(b.vx - b.w * g.ry + g.cx + g.gamma * g.ix);
    var by = -(b.vy + b.w * g.rx + g.cy + g.gamma * g.iy);
    var ox = g.ix, oy = g.iy;
    g.ix += g.i11 * bx + g.i12 * by; g.iy += g.i12 * bx + g.i22 * by;
    var l = Math.sqrt(g.ix * g.ix + g.iy * g.iy);
    if (l > g.max) { g.ix *= g.max / l; g.iy *= g.max / l; }
    var jx = g.ix - ox, jy = g.iy - oy;
    b.vx += b.im * jx; b.vy += b.im * jy; b.w += b.ii * (g.rx * jy - g.ry * jx);
  }

  function impulse(A, B, c, Px, Py) {
    A.vx -= A.im * Px; A.vy -= A.im * Py; A.w -= A.ii * (c.r1x * Py - c.r1y * Px);
    B.vx += B.im * Px; B.vy += B.im * Py; B.w += B.ii * (c.r2x * Py - c.r2y * Px);
  }

  function step(dt) {
    var i, j, k, it, A, B, b, key, arb, cs, c, old;
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (b.im) { b.vy += GRAVITY * dt; b.w *= 1 - ANG_DAMP * dt; }
    }
    var seen = {}, list = [];
    for (i = 0; i < bodies.length; i++) {
      A = bodies[i];
      if (A.ghost) continue;
      for (j = i + 1; j < bodies.length; j++) {
        B = bodies[j];
        if (B.ghost || (!A.im && !B.im)) continue;
        if (A.maxx < B.minx || B.maxx < A.minx || A.maxy < B.miny || B.maxy < A.miny) continue;
        cs = collide(A, B);
        if (!cs) continue;
        key = A.id + ":" + B.id;
        arb = arbiters[key];
        if (arb) {
          for (k = 0; k < cs.length; k++) {
            for (it = 0; it < arb.cs.length; it++) {
              old = arb.cs[it];
              if (old.id === cs[k].id) { cs[k].Pn = old.Pn; cs[k].Pt = old.Pt; }
            }
          }
          arb.cs = cs;
        } else {
          arb = arbiters[key] = { A: A, B: B, cs: cs, fr: Math.sqrt(A.fr * B.fr) };
        }
        seen[key] = 1;
      }
    }
    for (key in arbiters) if (arbiters.hasOwnProperty(key)) {
      if (seen[key]) list.push(arbiters[key]); else delete arbiters[key];
    }

    var invDt = 1 / dt;
    for (i = 0; i < list.length; i++) {
      arb = list[i]; A = arb.A; B = arb.B;
      for (k = 0; k < arb.cs.length; k++) {
        c = arb.cs[k];
        c.r1x = c.px - A.x; c.r1y = c.py - A.y; c.r2x = c.px - B.x; c.r2y = c.py - B.y;
        var tx = c.ny, ty = -c.nx;
        var rn1 = c.r1x * c.nx + c.r1y * c.ny, rn2 = c.r2x * c.nx + c.r2y * c.ny;
        var rt1 = c.r1x * tx + c.r1y * ty, rt2 = c.r2x * tx + c.r2y * ty;
        var q1 = c.r1x * c.r1x + c.r1y * c.r1y, q2 = c.r2x * c.r2x + c.r2y * c.r2y;
        c.mn = 1 / (A.im + B.im + A.ii * (q1 - rn1 * rn1) + B.ii * (q2 - rn2 * rn2));
        c.mt = 1 / (A.im + B.im + A.ii * (q1 - rt1 * rt1) + B.ii * (q2 - rt2 * rt2));
        c.bias = Math.min(300, -BETA * invDt * Math.min(0, c.sep + SLOP));
        impulse(A, B, c, c.Pn * c.nx + c.Pt * tx, c.Pn * c.ny + c.Pt * ty);
      }
    }
    if (grab) grabPre(dt);
    for (it = 0; it < ITER; it++) {
      if (grab) grabSolve();
      for (i = 0; i < list.length; i++) {
        arb = list[i]; A = arb.A; B = arb.B;
        for (k = 0; k < arb.cs.length; k++) {
          c = arb.cs[k];
          var dvx = B.vx - B.w * c.r2y - A.vx + A.w * c.r1y;
          var dvy = B.vy + B.w * c.r2x - A.vy - A.w * c.r1x;
          var dPn = c.mn * (-(dvx * c.nx + dvy * c.ny) + c.bias);
          var Pn0 = c.Pn; c.Pn = Math.max(Pn0 + dPn, 0); dPn = c.Pn - Pn0;
          impulse(A, B, c, dPn * c.nx, dPn * c.ny);
          var ux = c.ny, uy = -c.nx;
          dvx = B.vx - B.w * c.r2y - A.vx + A.w * c.r1y;
          dvy = B.vy + B.w * c.r2x - A.vy - A.w * c.r1x;
          var dPt = c.mt * -(dvx * ux + dvy * uy), maxPt = arb.fr * c.Pn;
          var Pt0 = c.Pt; c.Pt = Math.max(-maxPt, Math.min(maxPt, Pt0 + dPt)); dPt = c.Pt - Pt0;
          impulse(A, B, c, dPt * ux, dPt * uy);
        }
      }
    }
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (!b.im) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      place(b);
    }
  }

  /* ── 4. the rules ─────────────────────────────────────────────────────── */

  function held(b) { return !!grab && grab.b === b; }

  function towerTop() {
    var top = 0, i, b;
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (!b.pedestal && !b.ghost && !held(b) && b.miny < top) top = b.miny;
    }
    return top;
  }

  function toBasket(b) {
    var i = bodies.indexOf(b);
    if (i >= 0) bodies.splice(i, 1);
    b.shape.born = clock; lastBorn = clock;
    basket.push(b.shape);
  }

  function resetWorld() {
    bodies = []; arbiters = {}; basket = []; page = 0; grab = null; job = null;
    height = 0; settled = true; settleT = 0; camY = 0;
    var hw = PEDESTAL_W / 2;
    var ped = makeBody({ local: [{ x: -hw, y: -35 }, { x: hw, y: -35 }, { x: hw, y: 35 }, { x: -hw, y: 35 }] }, 0, 35, 0, true);
    ped.pedestal = true;
    bodies.push(ped);
  }

  /* One sixtieth of a second: the forge, the hold, the physics, the bricks
     that fell, the settling. */
  function tick() {
    var i, b, loose = 0, quiet = true;
    clock += TICK;
    if (job) {
      job.t += TICK;
      if (!job.out && job.t >= FORGE_S) {
        /* the brick is out of the mouth: only now is it seen */
        job.out = true; job.t = 0;
        page = Math.floor(basket.length / SLOTS);
        forgeImg.classList.remove("tw-work");
        W.Sound.ui("draw", 0.6);
        paint();
      } else if (job.out && job.t >= OUT_S) {
        /* the brick was written into the save when the forge was started
           (`start`): here it only lands */
        job.shape.born = clock; lastBorn = clock;
        basket.push(job.shape);
        job = null;
        if (settled && !grab) saveAll();
        paint();
      }
    }
    if (grab) {
      b = grab.b;
      grab.tx = wx(grab.sx); grab.ty = wy(grab.sy);
      settled = false; settleT = 0;
    }
    if (settled) return;
    for (i = 0; i < SUBSTEPS; i++) step(TICK / SUBSTEPS);
    for (i = bodies.length - 1; i >= 0; i--) {
      b = bodies[i];
      if (b.im && b.y > 600 && !held(b)) toBasket(b);
    }
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (!b.im) continue;
      loose++;
      if (b.vx * b.vx + b.vy * b.vy > SETTLE_V * SETTLE_V || Math.abs(b.w) > SETTLE_W) quiet = false;
    }
    settleT = quiet ? settleT + TICK : 0;
    if (!grab && (settleT >= SETTLE_TIME || !loose)) {
      settled = true;
      for (i = 0; i < bodies.length; i++) { bodies[i].vx = bodies[i].vy = bodies[i].w = 0; }
      height = 0 - towerTop();
      if (height > rec + 0.5) {
        rec = height;
        W.Sound.ui("tick", 0.4);
      }
      saveAll();
      paint();
    }
  }

  /* ── 5. the save ──────────────────────────────────────────────────────── */

  function r2(v) { return Math.round(v * 100) / 100; }
  function r5(v) { return Math.round(v * 100000) / 100000; }

  /* THE WHOLE STATE, written when everything is still and nothing is in the
     hand. `u` marks a tower saved while it was still moving (the tab was left
     in the middle of a fall): it is given the time to come to rest when it is
     read back. */
  function saveAll(moving) {
    var t = [], bk = [], i, b;
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (b.pedestal) continue;
      if (b.ghost || held(b)) { bk.push([b.shape.i, b.shape.f]); continue; }
      t.push([b.shape.i, b.shape.f, r2(b.x), r2(b.y), r5(b.a)]);
    }
    for (i = 0; i < basket.length; i++) bk.push([basket[i].i, basket[i].f]);
    if (job) bk.push([job.shape.i, job.shape.f]);
    var s = { v: 1, t: t, b: bk, r: Math.round(rec), n: forged };
    if (load.c || load.t) s.k = [load.c, load.t];
    if (moving) s.u = 1;
    MT.setTower(s);
  }

  /* WHAT WAS PAID FOR IS WRITTEN AT ONCE, whatever the tower is doing: a
     change is made to the state as it was last saved rather than a new
     picture taken of a tower that is moving or of a brick in the hand, so a
     game closed before the tower rests eats neither a brick nor a load. */
  function patch(fn) {
    var s = MT.tower();
    if (!s || s.v !== 1) { s = { v: 1, t: [], b: [], r: Math.round(rec), n: 0 }; }
    fn(s);
    /* `forged` is only known once the state was read back: a brick handed
       over by a gift before the tab was ever opened must not reset it. */
    if (loaded) s.n = forged;
    MT.setTower(s);
  }
  function saveForged(shape) { patch(function (s) { s.b.push([shape.i, shape.f]); }); }
  function saveLoad() {
    patch(function (s) { if (load.c || load.t) s.k = [load.c, load.t]; else delete s.k; });
  }

  function restore() {
    var s = MT.tower(), i, o;
    resetWorld();
    rec = 0; forged = 0; load = { c: 0, t: 0 };
    if (!s || s.v !== 1) return;
    if (s.k) load = { c: s.k[0] || 0, t: s.k[1] || 0 };
    for (i = 0; i < (s.b || []).length; i++) {
      o = s.b[i];
      if (BRICKS[o[0]]) basket.push(shapeOf(o[0], o[1]));
    }
    for (i = 0; i < (s.t || []).length; i++) {
      o = s.t[i];
      if (BRICKS[o[0]]) bodies.push(makeBody(shapeOf(o[0], o[1]), o[2], o[3], o[4], false));
    }
    rec = s.r || 0; forged = s.n || 0;
    settled = !s.u; settleT = 0;
    height = 0 - towerTop();
  }

  /* ── 6. the forge ─────────────────────────────────────────────────────── */

  /* LOADING: one insertion of coins or one ticket, paid as it goes in and
     kept in the save. Nothing more goes into a forge that is full or at work. */
  function insert(fuel) {
    if (job || !awake || points() >= FULL_PTS) { W.Sound.ui("deny", 0.5); return; }
    if (fuel === "coins") {
      var cost = price(), before = MT.coins();
      if (!MT.spend(cost)) { W.Sound.ui("deny", 0.5); return; }
      MT.spendFx(before, MT.coins());
      load.c++;
    } else {
      if (!MT.useTicket(1)) { W.Sound.ui("deny", 0.5); return; }
      load.t++;
    }
    saveLoad();
    W.Sound.ui("buy", 0.6, 0.9 + 0.5 * quality(points()));
    /* what was paid drops into the hopper */
    var drop = API.el("i", "tw-drop", API.icon(fuel === "coins" ? "coin" : "ticket", "tw-di"));
    drop.style.left = (forgeBox.x + GEO.forge.hopper[0] * forgeBox.w) + "px";
    drop.style.top = (forgeBox.y + GEO.forge.hopper[1] * forgeBox.h) + "px";
    stage.appendChild(drop);
    setTimeout(function () { if (drop.parentNode) drop.parentNode.removeChild(drop); }, 600);
    paint();
  }

  /* STARTING: the load becomes one brick, drawn on the odds the load bought.
     The brick is the player's from this instant — it is written into the
     save's basket with the load taken out, before the forge has moved. */
  function start() {
    var pts = points();
    if (job || !awake || pts <= 0) { W.Sound.ui("deny", 0.5); return; }
    var q = quality(pts), shape = roll(q);
    job = { shape: shape, t: 0, out: false, q: q };
    load = { c: 0, t: 0 };
    forged++;
    patch(function (s) { s.b.push([shape.i, shape.f]); delete s.k; });
    W.Sound.ui("tap", 0.6);
    forgeImg.classList.remove("tw-work");
    void forgeImg.offsetWidth;                    // restart the animation
    forgeImg.classList.add("tw-work");
    paint();
  }

  /* THE GAUGE: four bands from red to green on a half dial, and a needle on
     three nested turns — where the load stands (`--tw-q`, eased), then two
     swings of different lengths that never come back into step. It is a
     reading of a chance: the needle that would hold still would be a promise.
     All of it is CSS, so a forge nobody feeds costs no frame. */
  function gaugeNode() {
    var cx = GAUGE_W / 2, cy = 66, r = 50, bands = [[180, 137, "#ff4d5e"], [133, 92, "#ff9f43"], [88, 47, "#ffd43b"], [43, 0, "#51cf66"]];
    var svg = '<svg viewBox="0 0 ' + GAUGE_W + ' 76" aria-hidden="true">', i, a, b;
    function at(deg) {
      var t = deg * Math.PI / 180;
      return (cx + r * Math.cos(t)).toFixed(1) + " " + (cy - r * Math.sin(t)).toFixed(1);
    }
    for (i = 0; i < bands.length; i++) {
      a = bands[i][0]; b = bands[i][1];
      svg += '<path d="M' + at(a) + " A" + r + " " + r + " 0 0 1 " + at(b) + '" fill="none" stroke="' + bands[i][2] +
             '" stroke-width="14"/>';
    }
    svg += "</svg>";
    var g = API.el("div", "tw-gauge idle", svg + '<i class="tw-nd"><i class="tw-nw"><i class="tw-nn"></i></i></i><i class="tw-nh"></i>');
    g.setAttribute("role", "img");
    return g;
  }

  /* ── 6b. full screen ──────────────────────────────────────────────────── */

  /* THE STAGE OVER THE WHOLE FRAME: the tower and its basket, and nothing of
     the sheet. It is a card of the shell with no card drawn in it (the
     album's viewer is the other one): the veil, the door's sound, the cross
     in the frame's corner and ESCAPE are the view system's, and the stage is
     the SAME node, moved — the canvases, the tower and a brick's place in the
     basket go with it. The forge and its gauge stay behind: it is fed from
     the sheet. */
  var fullH = null;
  function relay() { if (awake && layout()) { dirty = 6; paint(); } }
  function goFull() {
    if (fullH || !MD || !awake || grab) return;
    fullH = MD.open({ kind: "tw-fullbox", card: false, dismiss: false, esc: true, bed: false, onHide: unFull });
    stage.classList.add("full");
    fullH.box.appendChild(stage);
    W.Cross.corner(fullH.box);
    relay();
  }
  function unFull() {
    if (!fullH) return;
    fullH = null;
    if (grab) { pointer = null; pUp(true); }
    stage.classList.remove("full");
    pageEl.insertBefore(stage, pageEl.firstChild);
    relay();
  }

  /* ── 7. the view ──────────────────────────────────────────────────────── */

  var API = null;
  var pageEl, stage, cvW, cvO, ctxW, ctxO, readEl, readFig, hintEl, viewBtn, fullBtn;
  var dock, forgeImg, gaugeEl, baskEl, lblEl, prevBtn, nextBtn, coinBtn, ticketBtn, goBtn;
  var shownZoom = null;
  var cw = 0, ch = 0, GROUND = 0, PANEL = 0, CAM_K = 0;
  var slotX = 0, slotY = 0, slotW = 0, forgeBox = { x: 0, y: 0, w: 0, h: 0 };
  var fontFam = "sans-serif", fontW = "700", shownFig = "", shownMove = null;
  var bgFoot = 0, bgH = 0, skyFill = null;

  function zoom() {
    if (!viewAll) return 1;
    return Math.min(1, (GROUND - 120) / (Math.max(height, -towerTop()) + 140));
  }
  function sx(x) { return cw / 2 + x * zoom(); }
  function sy(y) { return GROUND + (y - (viewAll ? 0 : camY)) * zoom(); }
  function wx(px) { return (px - cw / 2) / zoom(); }
  function wy(py) { return (py - GROUND) / zoom() + (viewAll ? 0 : camY); }

  function build(api) {
    API = api;
    var el = api.el;
    pageEl = el("div", "al-pg"); pageEl.id = "tw-page";
    pageEl.setAttribute("data-nopull", "");       // a brick is dragged here: the sheet must not follow

    stage = el("div", "tw-stage");
    cvW = document.createElement("canvas"); cvW.className = "tw-cv tw-world";
    readEl = el("div", "tw-read", "<small></small><b></b>");
    readFig = readEl.querySelector("b");
    hintEl = el("p", "tw-hint");
    /* two controls in the stage's corner: the stage over the whole frame,
       and the whole tower in the stage */
    fullBtn = el("button", "tw-view tw-fs kb-arc", api.icon("expand", "tw-vi"));
    fullBtn.addEventListener("click", goFull);
    viewBtn = el("button", "tw-view tw-zm kb-arc");
    viewBtn.addEventListener("click", function () {
      viewAll = !viewAll; dirty = 4;
      W.Sound.ui("tap", 0.45);
      paint();
    });

    dock = el("div", "tw-dock");
    forgeImg = document.createElement("img");
    forgeImg.className = "tw-forge"; forgeImg.alt = ""; forgeImg.draggable = false;
    gaugeEl = gaugeNode();
    baskEl = el("div", "tw-basket");
    lblEl = el("span", "tw-lbl");
    prevBtn = el("button", "tw-pg prev", api.icon("back", "tw-pi"));
    nextBtn = el("button", "tw-pg next", api.icon("next", "tw-pi"));
    prevBtn.addEventListener("click", function () { if (page > 0) { page--; dirty = 4; W.Sound.ui("tick", 0.4); paint(); } });
    nextBtn.addEventListener("click", function () { page++; dirty = 4; W.Sound.ui("tick", 0.4); paint(); });
    baskEl.appendChild(lblEl);
    baskEl.appendChild(prevBtn);
    baskEl.appendChild(nextBtn);
    dock.appendChild(baskEl);
    cvO = document.createElement("canvas"); cvO.className = "tw-cv tw-over";

    stage.appendChild(cvW);
    stage.appendChild(readEl);
    stage.appendChild(hintEl);
    stage.appendChild(fullBtn);
    stage.appendChild(viewBtn);
    stage.appendChild(dock);
    stage.appendChild(forgeImg);
    stage.appendChild(gaugeEl);
    stage.appendChild(cvO);

    /* THE FORGE'S THREE CONTROLS: what goes in — coins, a ticket, each a "+"
       and its price — and the one that starts it, which takes the rest of
       the row and shines once there is something to forge. */
    var feedRow = el("div", "tw-feed");
    coinBtn = el("button", "btn btn-buy tw-fb");
    ticketBtn = el("button", "btn btn-buy tw-fb");
    goBtn = el("button", "btn tw-go");
    coinBtn.addEventListener("click", function () { insert("coins"); });
    ticketBtn.addEventListener("click", function () { insert("ticket"); });
    goBtn.addEventListener("click", start);
    feedRow.appendChild(coinBtn);
    feedRow.appendChild(ticketBtn);
    feedRow.appendChild(goBtn);

    pageEl.appendChild(stage);
    pageEl.appendChild(feedRow);
    pageEl.style.display = "none";

    /* The stage takes what the sheet leaves it, and the sheet's own header
       and bar settle after the page is shown (the pills, a bar scaled to its
       row): the measures follow, or a slot would not be where it is drawn. */
    if (window.ResizeObserver) {
      new window.ResizeObserver(function () {
        if (wantShow && !awake) { show(); return; }
        if (awake && (stage.clientWidth !== cw || stage.clientHeight !== ch) && layout()) dirty = 6;
      }).observe(stage);
    }

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    return pageEl;
  }

  /* The stage is measured when it is shown: it takes whatever the sheet
     leaves it, and everything else is placed off that. */
  function layout() {
    cw = stage.clientWidth; ch = stage.clientHeight;
    if (!cw || !ch) return false;
    PANEL = ch - DOCK;
    GROUND = PANEL - 132;
    CAM_K = GROUND * 0.64;
    var q = Math.max(1, Math.min(2, (W.view && W.view.dpr) || 1));
    cvW.width = cvO.width = Math.round(cw * q);
    cvW.height = cvO.height = Math.round(ch * q);
    ctxW = cvW.getContext("2d", { alpha: false }); ctxO = cvO.getContext("2d");
    ctxW.setTransform(q, 0, 0, q, 0, 0); ctxO.setTransform(q, 0, 0, q, 0, 0);

    var cs = window.getComputedStyle(stage);
    fontFam = cs.fontFamily || fontFam; fontW = cs.fontWeight || fontW;

    /* the forge on the left of the dock, standing a little above it, and its
       gauge over its hopper */
    var f = GEO.forge, k = Math.min(FORGE_BOX / f.w, FORGE_MAXH / f.h);
    forgeBox = { w: f.w * k, h: f.h * k, x: 8, y: ch - 8 - f.h * k };
    forgeImg.src = ART[f.art];
    forgeImg.style.left = forgeBox.x + "px"; forgeImg.style.top = forgeBox.y + "px";
    forgeImg.style.width = forgeBox.w + "px"; forgeImg.style.height = forgeBox.h + "px";
    gaugeEl.style.left = Math.max(6, forgeBox.x + forgeBox.w / 2 - GAUGE_W / 2) + "px";
    gaugeEl.style.top = (forgeBox.y - GAUGE_H - 4) + "px";

    /* the basket takes the rest of the dock — all of it over the whole
       frame, where the forge is not */
    var full = !!fullH;
    COLS = full ? 4 : 3; SLOTS = COLS * ROWS;
    var bx = full ? 10 : forgeBox.x + forgeBox.w + 10, bw = cw - bx - 10;
    baskEl.style.left = bx + "px"; baskEl.style.width = bw + "px";
    slotW = bw / COLS; slotX = bx; slotY = PANEL + 30;

    /* the background: the picture's ground at the foot of the plinth, and the
       sky carried on above it from the colour the picture ends on */
    var g = GEO.bg, bh = g.h * cw / g.w, foot = GROUND + bh / 8;
    bgFoot = foot; bgH = bh;
    skyFill = ctxW.createLinearGradient(0, foot, 0, foot - bh - 4200);
    skyFill.addColorStop(0, g.top);
    skyFill.addColorStop(bh / (bh + 4200), g.top);
    skyFill.addColorStop((bh + 1700) / (bh + 4200), mixHex(g.top, "#16226a", 0.6));
    skyFill.addColorStop(1, "#05040f");
    return true;
  }

  function slotOf(n) {
    var s = n % SLOTS;
    return { x: slotX + (s % COLS) * slotW + slotW / 2, y: slotY + Math.floor(s / COLS) * SLOT_H + SLOT_H / 2 };
  }

  function drawBrick(c, shape, X, Y, a, k, alpha) {
    var e = shape.e, m = e.ws * k, im = pic(e.src), i;
    c.save();
    c.translate(X, Y); c.rotate(a);
    c.globalAlpha = alpha;
    if (im.complete && im.naturalWidth) {
      if (shape.f) c.scale(-1, 1);
      c.drawImage(im, -e.cx * m, -e.cy * m, e.w * m, e.h * m);
    } else {
      c.beginPath();
      for (i = 0; i < shape.local.length; i++) {
        if (i) c.lineTo(shape.local[i].x * k, shape.local[i].y * k);
        else c.moveTo(shape.local[i].x * k, shape.local[i].y * k);
      }
      c.closePath(); c.fillStyle = "rgba(255,255,255,.35)"; c.fill();
    }
    c.restore();
  }

  /* THE BACKGROUND IS PAINTED IN THE WORLD'S OWN CANVAS, never as a CSS
     layer. It was one twice — 7000 px moved by a transform, then a
     background-position written every frame — and both had the browser
     re-raster it in tiles while the camera climbs, which a phone shows late:
     the picture broke up behind the brick in the hand. Here the ground, the
     tower and the sky are one picture, so none can be late on the others. */
  function drawGround(c) {
    var im = pic(ART[GEO.bg.art]), ready = im.complete && im.naturalWidth;
    var fall = Math.max(0, Math.min(SKY_H - ch - 60, (viewAll ? 0 : -camY) * FALL)), y = bgFoot + fall - bgH;
    /* the picture is opaque: the sky is painted above it and under its foot,
       one pixel in so no seam shows between two fractions of a pixel */
    c.save();
    c.translate(0, fall);
    c.fillStyle = skyFill;
    if (ready && y < ch) {
      if (y > -1) c.fillRect(0, -fall, cw, y + 1);
      if (y + bgH < ch) c.fillRect(0, bgFoot - 1, cw, ch - y - bgH + 1);
    } else c.fillRect(0, -fall, cw, ch);
    c.restore();
    if (ready && y < ch) c.drawImage(im, 0, y, cw, bgH);
  }

  function drawWorld() {
    var c = ctxW, k = zoom(), i, b, m, y;
    drawGround(c);

    /* the ruler: one tick a metre */
    c.font = fontW + " 20px " + fontFam; c.textAlign = "left"; c.textBaseline = "middle";
    var every = k < 0.5 ? 5 : 1, topM = Math.ceil((Math.max(rec, height) + 900) / PX_PER_M);
    for (m = every; m <= topM; m += every) {
      y = sy(-m * PX_PER_M);
      if (y < 122 || y > GROUND) continue;
      c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(0, y - 1, m % 5 ? 12 : 22, 2);
      if (m % 5 === 0 || k >= 0.9) { c.fillStyle = "rgba(255,255,255,.62)"; c.fillText(m + " m", 28, y); }
    }
    /* the record */
    if (rec > 0) {
      y = sy(-rec);
      if (y > 90 && y < GROUND) {
        c.strokeStyle = "#ffd43b"; c.lineWidth = 3; c.setLineDash([12, 10]);
        c.beginPath(); c.moveTo(86, y); c.lineTo(cw - 16, y); c.stroke(); c.setLineDash([]);
      }
    }
    /* the plinth: its flat top on the line the physics stands on, its column
       carried down behind the dock */
    var pl = GEO.plinth, pim = pic(ART[pl.art]);
    if (pim.complete && pim.naturalWidth) {
      var pm = PEDESTAL_W / (pl.x1 - pl.x0) * k, X = sx(0) - (pl.x0 + pl.x1) / 2 * pm, Y = sy(0) - pl.top * pm;
      c.drawImage(pim, X, Y, pl.w * pm, pl.h * pm);
      var foot = Y + pl.h * pm;
      if (foot < PANEL + 4) c.drawImage(pim, 0, pl.h - 8, pl.w, 4, X, foot - 1, pl.w * pm, PANEL + 6 - foot);
    }
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i];
      if (b.pedestal || held(b)) continue;
      drawBrick(c, b.shape, sx(b.x), sy(b.y), b.a, k, 1);
    }
  }

  function drawOver() {
    var c = ctxO, k = zoom(), i, s, at, age, pop;
    c.clearRect(0, 0, cw, ch);
    for (i = 0; i < SLOTS; i++) {
      s = basket[page * SLOTS + i];
      if (!s) continue;
      at = slotOf(i);
      age = Math.min(1, (clock - s.born) / 0.25); pop = 1 + 0.35 * Math.sin(age * Math.PI) * (1 - age);
      drawBrick(c, s, at.x, at.y, 0, THUMB * (0.4 + 0.6 * age) * pop, 1);
    }
    /* the brick the forge has just thrown out, on its way to its slot */
    if (job && job.out) {
      var u = Math.min(1, job.t / OUT_S), e = 1 - (1 - u) * (1 - u);
      var mx = forgeBox.x + GEO.forge.mouth[0] * forgeBox.w, my = forgeBox.y + GEO.forge.mouth[1] * forgeBox.h;
      at = slotOf(basket.length);
      drawBrick(c, job.shape, mx + (at.x - mx) * e, my + (at.y - my) * e - Math.sin(u * Math.PI) * 70,
        (1 - e) * -2.4, THUMB * (0.3 + 0.7 * e), 1);
    }
    if (grab) {
      var b = grab.b;
      drawBrick(c, b.shape, sx(b.x), sy(b.y), b.a, k * 1.03, b.ghost ? 0.6 : 1);
      c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 2;
      c.beginPath(); c.arc(sx(b.x + grab.rx), sy(b.y + grab.ry), 7, 0, 6.3); c.fill(); c.stroke();
    }
  }

  /* what moves with the tower between two paints: the figure, and the
     dimming of a height that does not count yet */
  function drawRead() {
    var fig = metres(settled ? height : Math.max(0, -towerTop()));
    if (fig !== shownFig) { shownFig = fig; readFig.textContent = fig; }
    if (shownMove !== !settled) { shownMove = !settled; readEl.classList.toggle("moving", !settled); }
  }

  /* Everything written in words and figures, and whether a button can act.
     Called when the wallet, the basket or the language moves — never per frame. */
  function paint() {
    if (!API || !pageEl) return;
    var cost = price(), pages = Math.max(1, Math.ceil(basket.length / SLOTS));
    if (page >= pages) page = pages - 1;
    var pts = points(), room = pts < FULL_PTS, q = job ? job.q : quality(pts);
    coinBtn.innerHTML = '<span>+</span><span class="btn-badge">' + API.icon("coin") + MT.num(cost) + "</span>";
    ticketBtn.innerHTML = '<span>+</span><span class="btn-badge">' + API.icon("ticket") + "1</span>";
    coinBtn.setAttribute("aria-label", T.insertCoins); ticketBtn.setAttribute("aria-label", T.insertTicket);
    coinBtn.disabled = !!job || !room || MT.coins() < cost;
    ticketBtn.disabled = !!job || !room || MT.tickets() < 1;
    goBtn.innerHTML = API.icon("play") + "<span>" + T.forge + "</span>";
    goBtn.disabled = !!job || pts <= 0;
    goBtn.classList.toggle("btn-shiny", pts > 0 && !job);
    /* the gauge: at rest with nothing in it, on the load otherwise, and
       racing while the forge is at work on what it was given */
    gaugeEl.style.setProperty("--tw-q", q.toFixed(3));
    gaugeEl.classList.toggle("idle", !job && pts <= 0);
    gaugeEl.classList.toggle("work", !!job && !job.out);
    gaugeEl.setAttribute("aria-label", T.gauge);
    readEl.querySelector("small").textContent = W.upper(T.height);
    lblEl.textContent = W.upper(T.basket) + (basket.length ? " · " + basket.length : "");
    prevBtn.style.display = nextBtn.style.display = pages > 1 ? "" : "none";
    prevBtn.disabled = page <= 0; nextBtn.disabled = page >= pages - 1;
    prevBtn.setAttribute("aria-label", T.prev); nextBtn.setAttribute("aria-label", T.next);
    viewBtn.setAttribute("aria-label", viewAll ? T.close : T.whole);
    viewBtn.classList.toggle("on", viewAll);
    if (shownZoom !== viewAll) {
      shownZoom = viewAll;
      viewBtn.innerHTML = API.icon(viewAll ? "zoomIn" : "zoomOut", "tw-vi");
    }
    fullBtn.setAttribute("aria-label", T.full);
    hintEl.textContent = bodies.length > 1 || grab || job ? "" : basket.length ? T.carry : T.feed;
    if (API.stock) {
      API.stock([
        { tone: "ticket", pic: "ticket", n: MT.tickets(), label: T.tickets },
        { tone: "coins", pic: "trophy", n: Math.round(rec), fig: metres(rec), label: T.record }
      ]);
    }
    dirty = 4;
  }

  /* ── 8. the hand ──────────────────────────────────────────────────────── */

  function inside(local, x, y) {
    var sign = 0, i, p, q, c;
    for (i = 0; i < local.length; i++) {
      p = local[i]; q = local[(i + 1) % local.length];
      c = (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
      if (c !== 0) { if (sign && (c > 0) !== (sign > 0)) return false; sign = c; }
    }
    return true;
  }
  /* the loose brick under a point, with a thumb's slack around it */
  function pick(x, y) {
    var best = null, bm = PICK_SLACK / zoom(), i, j, b, m, d;
    for (i = bodies.length - 1; i >= 0; i--) {
      b = bodies[i];
      if (!b.im) continue;
      m = -1e9;
      for (j = 0; j < b.n; j++) {
        d = b.wn[j].x * (x - b.wv[j].x) + b.wn[j].y * (y - b.wv[j].y);
        if (d > m) m = d;
      }
      if (m < bm) { bm = m; best = b; }
    }
    return best;
  }
  function hold(b, lx, ly, px, py) {
    if (Math.sqrt(lx * lx + ly * ly) < CENTER_SNAP) { lx = 0; ly = 0; }
    grab = { b: b, lx: lx, ly: ly, sx: px, sy: py, tx: wx(px), ty: wy(py), ix: 0, iy: 0, rx: 0, ry: 0 };
    settled = false; settleT = 0;
    stage.classList.add("holding");
    paint();
  }
  function pDown(px, py) {
    var b, s;
    if (grab) return;
    /* out of the basket, held by the point of the thumbnail that was pressed */
    if (py >= slotY && py < slotY + ROWS * SLOT_H && px >= slotX && px < slotX + COLS * slotW) {
      var col = Math.floor((px - slotX) / slotW), row = Math.floor((py - slotY) / SLOT_H);
      var n = row * COLS + col, idx = page * SLOTS + n;
      if (!basket[idx]) return;
      s = basket.splice(idx, 1)[0];
      var at = slotOf(n), lx = (px - at.x) / THUMB, ly = (py - at.y) / THUMB;
      if (!inside(s.local, lx, ly)) { lx = 0; ly = 0; }
      b = makeBody(s, wx(px) - lx, wy(py) - ly, 0, false);
      b.ghost = true;
      bodies.push(b);
      hold(b, lx, ly, px, py);
      return;
    }
    if (py >= PANEL) return;
    var x = wx(px), y = wy(py);
    b = pick(x, y);
    if (!b) return;
    var c = Math.cos(b.a), sn = Math.sin(b.a), dx = x - b.x, dy = y - b.y;
    hold(b, c * dx + sn * dy, -sn * dx + c * dy, px, py);
  }
  /* A brick out of the basket is a GHOST for as long as it is held: carried
     up through the tower, it went solid the moment it had room and the hand
     then dragged it through the bricks already laid. It turns solid where it
     is LET GO — lifted first, if it was dropped into another brick, to the
     first place it fits, where it starts still. */
  function overlaps(b) {
    for (var i = 0; i < bodies.length; i++) {
      if (bodies[i] !== b && !bodies[i].ghost && collide(b, bodies[i])) return true;
    }
    return false;
  }
  function land(b) {
    var lifted = false, roof = towerTop() - 800;
    while (overlaps(b) && b.y > roof) { b.y -= 4; place(b); lifted = true; }
    if (lifted) { b.vx = b.vy = b.w = 0; }
    b.ghost = false;
  }
  /* `back`: the brick goes back to the basket whatever it was over (the
     page left, the full screen put away) */
  function pUp(back) {
    if (!grab) return;
    var b = grab.b, v;
    if (back || grab.sy >= PANEL) toBasket(b);
    else {
      if (b.ghost) land(b);
      v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (v > THROW_MAX) { b.vx *= THROW_MAX / v; b.vy *= THROW_MAX / v; }
      b.w = Math.max(-6, Math.min(6, b.w));
    }
    grab = null; settled = false; settleT = 0;
    stage.classList.remove("holding");
    paint();
  }

  var pointer = null;
  /* the frame is scaled to the screen: a pointer is brought back to design px */
  function toStage(e) {
    var r = stage.getBoundingClientRect();
    return [(e.clientX - r.left) * cw / r.width, (e.clientY - r.top) * ch / r.height];
  }
  function onDown(e) {
    if (pointer !== null || !awake || (e.target && e.target.closest && e.target.closest("button"))) return;
    var p = toStage(e);
    pDown(p[0], p[1]);
    if (grab) {
      pointer = e.pointerId;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
      e.preventDefault();
    }
  }
  function onMove(e) {
    if (e.pointerId !== pointer || !grab) return;
    var p = toStage(e);
    grab.sx = p[0]; grab.sy = p[1];
  }
  function onUp(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    pUp();
  }

  /* ── 9. the loop ──────────────────────────────────────────────────────── */

  var raf = 0, last = 0, acc = 0;
  function frame(now) {
    if (!awake) return;
    acc += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    while (acc >= TICK) { tick(); acc -= TICK; }
    var top = towerTop(), look = grab && !viewAll ? Math.min(top, grab.b.y) : top;
    var target = Math.min(0, Math.max(look, top - 500) + CAM_K);
    var moving = Math.abs(target - camY) > 0.4;
    if (moving) camY += (target - camY) * 0.12;
    /* a tower that stands still, with nothing in the hand, is not redrawn */
    if (!settled || grab || job || moving || dirty > 0 || clock - lastBorn < 0.4) {
      if (dirty > 0) dirty--;
      drawWorld(); drawOver(); drawRead();
    }
    raf = window.requestAnimationFrame(frame);
  }

  /* The album can show this page before the sheet has given the stage its
     size (the top bar's door opens the room and the page in one tick): the
     wake is then left to the stage's ResizeObserver, or the page stayed a
     half-drawn stage until the tab was changed. */
  var wantShow = false;
  function show() {
    if (awake) { paint(); return; }
    wantShow = true;
    if (!layout()) return;
    wantShow = false;
    if (!loaded) { loaded = true; restore(); }
    awake = true; last = 0; acc = 0; dirty = 6; shownFig = ""; shownMove = null;
    paint();
    raf = window.requestAnimationFrame(frame);
  }

  /* The tab or the album is left. A brick in the hand goes back to the
     basket, a tower still falling is given a few seconds to finish, and the
     state is written. */
  function sleep() {
    wantShow = false;
    if (!awake) return;
    var g;
    if (fullH) fullH.close();
    if (grab) { pointer = null; pUp(true); }
    for (g = 0; !settled && g < 360; g++) tick();
    if (!settled) saveAll(true);
    awake = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  }
  window.addEventListener("pagehide", function () { if (awake && loaded && !settled) saveAll(true); });
  /* a phone may empty a canvas while the game is in the background, and a
     tower at rest is not redrawn on its own: the stage would come back black */
  document.addEventListener("visibilitychange", function () { if (awake && !document.hidden) dirty = 6; });

  /* ── 10. a brick as a reward ──────────────────────────────────────────── */

  /* THE SHELL'S GIFTS PAY BRICKS TOO (meta.js, `randomReward` and
     `mysteryReward`): the map's chests, the daily road's gift days, the
     three-star boxes and the shop's mystery gift. A reward is rolled when its
     card opens and granted only if it is picked, so the two are apart: `draw`
     rolls a brick and changes nothing, `give` puts it in the basket.

     A reward is ONE INTEGER, the sheet's cut and its mirror (`i * 2 + f`),
     because the reward value meta.js passes around is `{ kind, n }` and the
     daily road keeps it in its save. It is forged on the load its box is
     worth, counted in TICKETS (meta.js: half a ticket for a plain gift, one
     for a rich one, three for the shop's mystery gift) and turned into
     points at the rate a ticket is (`ticketLoad`), so a brick out of a box
     is worth what the box's other outcomes are — up to a full forge, the
     most one brick takes. `giftWorth` is that same load in coins. */
  function codeOf(shape) { return shape.i * 2 + shape.f; }
  function fromCode(code) {
    code = Math.max(0, Math.floor(+code || 0));
    var i = code >> 1;
    return BRICKS[i] ? { i: i, f: code & 1 } : { i: 0, f: 0 };
  }
  function giftDraw(tickets) { return codeOf(roll(quality(ticketLoad(tickets)))); }
  function giftWorth(tickets) { return ticketLoad(tickets) * price(); }
  function giftGive(code) {
    var c = fromCode(code), o = shapeOf(c.i, c.f);
    if (loaded) { o.born = clock; lastBorn = clock; basket.push(o); dirty = 4; }
    saveForged(o);
    if (awake) paint();
  }

  /* ── 11. the module ───────────────────────────────────────────────────── */

  /* for the DEV view (packages/webshell/dev.js): bricks for nothing */
  if (W.Dev) {
    W.Dev.entry({ group: "Shell", label: "Tower, six bricks", sub: "Six forged bricks in the basket, for nothing",
      run: function () {
        for (var i = 0; i < 6; i++) {
          var o = roll(i % 2 ? quality(MID_PTS) : 0);
          if (loaded) { o.born = clock; lastBorn = clock; basket.push(o); }
          saveForged(o);
        }
        if (awake) paint();
      } });
  }

  window.__TOWER__ = {
    active: function () { return true; },
    build: build,
    show: show,
    sleep: sleep,
    paint: paint,
    tab: function () { return T.tab; },
    /* the tab's picture: three of the game's own bricks, stacked */
    tabIcon: function () {
      var p = POOL.polished || POOL.cut || [0], c = POOL.cut || p;
      var list = [BRICKS[p[0]], BRICKS[c[0]], BRICKS[p[p.length > 1 ? 1 : 0]]], out = "", i;
      for (i = 0; i < list.length; i++) out += '<img src="' + list[i].src + '" alt="">';
      return '<span class="wv-ti tw-ti" aria-hidden="true">' + out + "</span>";
    },
    title: function () { return T.title; },
    /* what the ranking writes (menu.js, RECORDS): the tower as it stands and
       the highest it ever held still, in metres. Read off the save the first
       time, exactly as the tab would — the world it builds is the one the tab
       then opens on, so nothing is restored twice. */
    stats: function () {
      if (!loaded) { loaded = true; restore(); }
      var h = Math.max(0, -towerTop());
      return { height: metres(h), record: metres(Math.max(rec, h)), h: h, r: Math.max(rec, h) };
    },
    /* a brick as a reward (section 10): rolled, granted, named, drawn, and
       its tier — rough, cut, polished or slippery */
    draw: giftDraw,
    give: giftGive,
    worth: giftWorth,
    src: function (code) { return BRICKS[fromCode(code).i].src; },
    tier: function (code) { return BRICKS[fromCode(code).i].tier; },
    label: function (code) { return W.upper(T[BRICKS[fromCode(code).i].tier] || T.cut); },
    setLang: function (code) {
      LANG = STRINGS[code] ? code : "en";
      T = STRINGS[LANG];
      shownFig = "";
      if (awake) paint();
    },
    /* what a test reads back and drives the tower with, in the stage's design px */
    state: function () {
      return { bodies: bodies, basket: basket, grab: grab, job: job, height: height, record: rec,
               settled: settled, forged: forged, price: price(), slot: slotOf, panel: PANEL, ground: GROUND,
               load: load, points: points(), fullPoints: FULL_PTS, ticketPoints: ticketPts(),
               quality: quality(points()), odds: oddsAt,
               full: !!fullH };
    }
  };
})();
