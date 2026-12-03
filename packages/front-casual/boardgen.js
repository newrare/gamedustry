/*
  front-casual — THE BOARD'S GENERATOR: the five boards of the level map
  (board.js, layout F of lab/mobile-stages.html), drawn from the game's slug
  and its `stages.seed`, so two games never climb the same roads.

  It writes the boards in the board's own TEXT — one character a place, one a
  road (`MAPS`), and what three stars or a curiosity reveal (`VEILS`) — so
  board.js and the lab read a generated board exactly as they read a drawn
  one. The legend is board.js's (section 1).

  WHAT A WORLD TEACHES is fixed, band by band (`RECIPES`): world 1 a rock and
  a hidden bonus, plus the far level of world 4 standing in its portal;
  world 2 a key and its door, a pair of portals to the keep, a bridge;
  world 3 a stars gate and a curiosity; world 4 the curiosity that hides the
  far level's way in, two bridges; world 5 the keep on the road out. WHERE
  each of them stands is the seed's.

  THE RULES — every board is checked against them after it is drawn
  (`check`), and a draw that breaks one is thrown away and drawn again:
    the grid    four columns by six rows, its four corners empty (the islet
                template cuts them out); the way in on the bottom row, the way
                out on the top one
    the climb   every level, the keep and the way out are reached from the
                way in WITHOUT breaking a rock or a curiosity, without a
                bridge, a stars gate or anything hidden — the keep's lock
                counts as open once the keep is reached, a door once its key
                is. A level is never optional.
    a rock      only ever guards an optional branch: a gift behind it
    a curiosity the same, and what it hides is a reward (or, on world 4, the
                far level's way in)
    a portal    the end of ONE road; the pair stands three cells apart at
                least, and its way out leads where no road does (the keep)
    a bridge    a shortcut between two places already reached, never
                touching a portal
    a secret    three stars on a level reveal a reward or lay a bridge, never
                a level; one level holds one secret at most

  A draw is a twentieth of a millisecond and most are thrown away (a recipe
  rarely fits the twenty cells at the first try); if none passes in 5000,
  the drawn boards below stand in and the console says so.
*/
(function () {
  "use strict";

  var COLS = 4, ROWS = 6, TRIES = 5000;

  /* what each world deals, in the board's characters: a chain is
     guard + what it guards, hung off the free roads */
  var RECIPES = [
    { start: true, lock: true, levels: 5, chains: [["R", "H"]], hidden: 1, far: true },
    { lock: true, levels: 5, chains: [["R", "H"], ["D", "T"]], key: true, portal: true, bridges: 1 },
    { lock: true, levels: 5, chains: [["R", "H"], ["D", "T"], ["G", "B"], ["C", "H"]], key: true },
    { lock: true, levels: 4, chains: [["C", "W"], ["G", "T"]], bridges: 2 },
    { lock: false, levels: 5, chains: [["R", "H"]], bridges: 1 }
  ];

  /* the boards as they were drawn by hand: the fallback, never the rule */
  var DRAWN = {
    maps: [
      ["  o-^  ", "  | |  ", "o-L X H", "|   | |", "o-L-o-F", "    |  ", "L-R-o Q", "    | |", "L-o-L Y", "  | |  ", "  B S  "],
      ["  ^-X  ", "    |  ", "F   L T", "|   | |", "P L=o-D", "  | |  ", "K-L-L H", "    | |", "  P o-R", "  | |  ", "  L-v  "],
      ["  D-^  ", "  | |  ", "L-o X H", "|   | |", "o   L F", "|   | |", "L-G-o L", "|   | |", "C-K L-o", "  | |  ", "  R-v  "],
      ["  ^-X  ", "  | |  ", "L-o o-o", ":     |", "o-F C L", "|     |", "L-W T=o", "|     |", "o-o-L-o", "  |    ", "  v    "],
      ["  ^    ", "  |    ", "L-F-L-o", "|     |", "o H   L", "| |   |", "L-o-R-o", "|     |", "o-o o-o", "  | |  ", "  v-L  "]
    ],
    veils: [{ 8: "A", 9: "  a", 10: "  a" }, { 4: "   b", 6: "  B" }, { 7: "c", 8: "Cc" }, { 3: "e", 4: "    G F", 6: "Egg  f" }, {}]
  };

  /* ── helpers (ES5) ─────────────────────────────────────────────────────── */

  function rng(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var v = Math.imul(a ^ (a >>> 15), 1 | a);
      v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
  function usable(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    return !((r === 0 || r === ROWS - 1) && (c === 0 || c === COLS - 1));
  }
  function nbs(r, c) {
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(function (p) { return usable(p[0], p[1]); });
  }
  function ck(r, c) { return r + "," + c; }
  function rk(a, b) { return a.r < b.r || (a.r === b.r && a.c < b.c) ? ck(a.r, a.c) + "|" + ck(b.r, b.c) : ck(b.r, b.c) + "|" + ck(a.r, a.c); }
  function man(a, b) { return Math.abs(a.r - b.r) + Math.abs(a.c - b.c); }
  function noY(maps) {
    /* the lab's far level has no portal of its own and no road to it */
    return maps.map(function (m) {
      var out = m.slice();
      for (var r = 0; r < out.length; r += 2) {
        var y = out[r].indexOf("Y");
        if (y < 0) continue;
        out[r] = out[r].slice(0, y) + " " + out[r].slice(y + 1);
        [[r, y - 1], [r, y + 1], [r - 1, y], [r + 1, y]].forEach(function (p) {
          if (out[p[0]] && /[-|=:]/.test(out[p[0]].charAt(p[1]))) out[p[0]] = out[p[0]].slice(0, p[1]) + " " + out[p[0]].slice(p[1] + 1);
        });
      }
      return out;
    });
  }

  /* ── one draw of one board ─────────────────────────────────────────────── */

  /* why the last draw stopped, for a tool that wants to tune the recipes */
  var lastFail = "";
  function fail(why) { lastFail = why; return null; }

  function attempt(rc, R, opts) {
    function ri(n) { return Math.floor(R() * n); }
    function pick(a) { return a.length ? a[ri(a.length)] : null; }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = ri(i + 1), v = a[i]; a[i] = a[j]; a[j] = v; } return a; }

    var cells = {}, roads = {}, free = [], pending = [], letter = 0;
    function at(r, c) { return cells[ck(r, c)]; }
    function empty(r, c) { return usable(r, c) && !at(r, c); }
    function put(r, c, ch, o) { var n = { r: r, c: c, ch: ch, v: " " }; for (var k in o) n[k] = o[k]; cells[ck(r, c)] = n; return n; }
    function link(a, b, o) { var e = { a: a, b: b, v: " " }; for (var k in o) e[k] = o[k]; roads[rk(a, b)] = e; return e; }
    function linked(a, b) { return !!roads[rk(a, b)]; }
    function emptyNbs(n) { return nbs(n.r, n.c).filter(function (p) { return empty(p[0], p[1]); }); }
    function nextLetter() { return "abcdefgh".charAt(letter++); }
    /* the road distance between two places, over the roads laid so far */
    function hops(a, b) {
      var seen = {}, q = [[a, 0]];
      seen[ck(a.r, a.c)] = 1;
      while (q.length) {
        var it = q.shift(), n = it[0];
        if (n === b) return it[1];
        for (var k in roads) {
          var e = roads[k], o = e.a === n ? e.b : e.b === n ? e.a : null;
          if (o && !seen[ck(o.r, o.c)]) { seen[ck(o.r, o.c)] = 1; q.push([o, it[1] + 1]); }
        }
      }
      return 99;
    }

    /* 1. the way in, the way out and the road between them */
    var inC = 1 + ri(2), outC = 1 + ri(2), maxLen = (inC === outC ? 6 : 7) + ri(4), path = null, budget = 3000;
    (function walk(p, seen) {
      if (path || --budget < 0) return;
      var last = p[p.length - 1];
      if (last[0] === 0 && last[1] === outC) { if (p.length >= 6) path = p.slice(); return; }
      if (p.length >= maxLen) return;
      /* climbing is likelier than going down, so the road reads upward. The
         weights are drawn before the sort: a comparator that draws would make
         the board depend on the engine's sorting algorithm. */
      var next = nbs(last[0], last[1]).filter(function (q) { return !seen[ck(q[0], q[1])]; })
        .map(function (q) { return { q: q, w: (q[0] - last[0]) + (R() - 0.5) * 1.6 }; })
        .sort(function (x, y) { return x.w - y.w; })
        .map(function (x) { return x.q; });
      next.forEach(function (q) { seen[ck(q[0], q[1])] = 1; p.push(q); walk(p, seen); p.pop(); seen[ck(q[0], q[1])] = 0; });
    })([[ROWS - 1, inC]], (function () { var s = {}; s[ck(ROWS - 1, inC)] = 1; return s; })());
    if (!path) return fail("path");

    var nodes = path.map(function (p, i) {
      var last = i === path.length - 1, gate = i === path.length - 2;
      return put(p[0], p[1], i === 0 ? (rc.start ? "S" : "v") : last ? "^" : gate ? (rc.lock ? "X" : "F") : "o");
    });
    for (var i = 1; i < nodes.length; i++) link(nodes[i - 1], nodes[i]);
    var inner = nodes.slice(1, nodes.length - 2);
    var onPath = Math.min(inner.length, rc.levels, 2 + ri(rc.levels - 1));
    shuffle(inner.slice()).slice(0, onPath).forEach(function (n) { n.ch = "L"; });
    free = nodes.slice(0, nodes.length - 2);
    var left = rc.levels - onPath;

    /* 2. the chains: a guard and what it guards, hung off a free place */
    for (i = 0; i < rc.chains.length; i++) {
      var guard = rc.chains[i][0], prize = rc.chains[i][1], opts2 = [];
      free.forEach(function (a) {
        emptyNbs(a).forEach(function (p1) {
          nbs(p1[0], p1[1]).forEach(function (p2) {
            if (empty(p2[0], p2[1]) && !(p2[0] === a.r && p2[1] === a.c)) opts2.push([a, p1, p2]);
          });
        });
      });
      var ch = pick(opts2);
      if (!ch) return fail("chain " + guard);
      var g = put(ch[1][0], ch[1][1], guard), z = put(ch[2][0], ch[2][1], prize);
      link(ch[0], g);
      if (guard === "C") {
        /* a curiosity: broken, it shows the road and what stands past it */
        var lc = nextLetter();
        g.v = lc.toUpperCase(); z.v = lc;
        link(g, z, { v: lc });
      } else link(g, z);
      if (prize === "W") z.farIn = true;
    }

    /* 3. what no road reaches: the keep past its portal, the far level past its own */
    var isle = [];
    if (rc.portal) isle.push(["P", "F"]);
    if (rc.far) isle.push(opts.farPortal ? ["Y", "Q"] : ["Q"]);
    for (i = 0; i < isle.length; i++) {
      var two = isle[i], spots = [];
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
        if (!empty(r, c)) continue;
        if (two.length === 1) spots.push([[r, c]]);
        else nbs(r, c).forEach(function (q) { if (empty(q[0], q[1])) spots.push([[r, c], q]); });
      }
      var sp = pick(spots);
      if (!sp) return fail("isle " + two[0]);
      var first = put(sp[0][0], sp[0][1], two[0]);
      if (two.length > 1) link(first, put(sp[1][0], sp[1][1], two[1]));
    }

    /* 4. the single places on the free roads: the keep, the key, the
       portal's way in (three cells from its way out at least), the levels
       left — a level hung there is a free place itself, so a branch grows */
    function leaf(chc, ok) {
      var cand = [];
      free.forEach(function (a) { emptyNbs(a).forEach(function (p) { if (!ok || ok(p)) cand.push([a, p]); }); });
      var lf = pick(cand);
      if (!lf) return null;
      var n = put(lf[1][0], lf[1][1], chc);
      link(lf[0], n);
      return n;
    }
    var ends = [], end1;
    if (rc.lock && !rc.portal) { end1 = leaf("F"); if (!end1) return fail("keep"); ends.push(end1); }
    if (rc.key) { end1 = leaf("K"); if (!end1) return fail("key"); ends.push(end1); }
    if (rc.portal) {
      var pOut = null;
      for (var k0 in cells) if (cells[k0].ch === "P") pOut = cells[k0];
      if (!leaf("P", function (p) { return man({ r: p[0], c: p[1] }, pOut) >= 3; })) return fail("portal in");
    }
    for (i = 0; i < left; i++) {
      var lv = leaf("L");
      if (!lv) return fail("level");
      free.push(lv);
    }

    /* 5. the shortcuts: a bridge that is down, laid by three stars, between
       two free places the roads keep three steps apart */
    /* the keep and the key hung on a free road may end a shortcut too */
    var plain = free.filter(function (n) { return n.ch === "L" || n.ch === "o" || n.ch === "v" || n.ch === "S"; }).concat(ends);
    function pairs() {
      var out = [];
      plain.forEach(function (a) {
        plain.forEach(function (b) {
          if (man(a, b) === 1 && rk(a, b) === ck(a.r, a.c) + "|" + ck(b.r, b.c) && !linked(a, b) && hops(a, b) >= 3) out.push([a, b]);
        });
      });
      return out;
    }
    for (i = 0; i < (rc.bridges || 0); i++) {
      var br = pick(pairs());
      if (!br) return fail("bridge");
      var lb = nextLetter();
      link(br[0], br[1], { broken: true, v: lb });
      pending.push({ v: lb, near: br[0], not: br });
    }
    /* 6. a secret road to a bonus, shown by three stars */
    for (i = 0; i < (rc.hidden || 0); i++) {
      var hs = leaf("B");
      if (!hs) return fail("hidden");
      var lh = nextLetter(), from = null;
      for (var k1 in roads) if (roads[k1].a === hs || roads[k1].b === hs) from = roads[k1];
      hs.v = lh; from.v = lh;
      pending.push({ v: lh, near: hs });
    }
    /* 7. one more plain road, now and then: a second way round */
    if (R() < 0.5) { var lp = pick(pairs()); if (lp) link(lp[0], lp[1]); }

    /* 8. who holds each secret: the nearest level free of one */
    for (i = 0; i < pending.length; i++) {
      var pd = pending[i], best = null;
      plain.forEach(function (n) {
        if (n.ch !== "L" || n.v !== " " || (pd.not && (pd.not[0] === n || pd.not[1] === n))) return;
        var d = man(n, pd.near) + R() * 0.5;
        if (!best || d < best.d) best = { n: n, d: d };
      });
      if (!best) return fail("holder");
      best.n.v = pd.v.toUpperCase();
    }

    /* 9. as text */
    var map = [], veil = {};
    function setc(arr, line, col, chr) { arr[line] = arr[line].slice(0, col) + chr + arr[line].slice(col + 1); }
    var vl = [];
    for (i = 0; i < ROWS * 2 - 1; i++) { map.push("       "); vl.push("       "); }
    for (var k2 in cells) { var n2 = cells[k2]; setc(map, n2.r * 2, n2.c * 2, n2.ch); setc(vl, n2.r * 2, n2.c * 2, n2.v); }
    for (var k3 in roads) {
      var e = roads[k3], a = e.a.r < e.b.r || (e.a.r === e.b.r && e.a.c < e.b.c) ? e.a : e.b, horiz = e.a.r === e.b.r;
      var line = horiz ? a.r * 2 : a.r * 2 + 1, col = horiz ? a.c * 2 + 1 : a.c * 2;
      setc(map, line, col, e.broken ? (horiz ? "=" : ":") : horiz ? "-" : "|");
      setc(vl, line, col, e.v);
    }
    vl.forEach(function (s, li) { var t = s.replace(/\s+$/, ""); if (t) veil[li] = t; });
    return { map: map, veil: veil };
  }

  /* ── the rules, read back off the text ─────────────────────────────────── */

  function parse(map, veil) {
    var cells = {}, edges = [];
    function vch(line, col) { return ((veil || {})[line] || "").charAt(col) || " "; }
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var ch = (map[r * 2] || "").charAt(c * 2);
      if (ch && ch !== " ") cells[ck(r, c)] = { r: r, c: c, ch: ch, v: vch(r * 2, c * 2), roads: [] };
    }
    function way(a, b, ch, v) {
      if (!a || !b || !ch || ch === " ") return;
      var e = { a: a, b: b, broken: ch === "=" || ch === ":", hid: v >= "a" && v <= "z", v: v };
      edges.push(e); a.roads.push(e); b.roads.push(e);
    }
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS - 1; c++) way(cells[ck(r, c)], cells[ck(r, c + 1)], map[r * 2].charAt(c * 2 + 1), vch(r * 2, c * 2 + 1));
    for (r = 0; r < ROWS - 1; r++) for (c = 0; c < COLS; c++) way(cells[ck(r, c)], cells[ck(r + 1, c)], map[r * 2 + 1].charAt(c * 2), vch(r * 2 + 1, c * 2));
    return { cells: cells, edges: edges };
  }

  /* the problems of one board, [] when it keeps every rule */
  function checkOne(b, map, veil, opts) {
    var rc = RECIPES[b], P = parse(map, veil), bad = [], all = [], k;
    for (k in P.cells) all.push(P.cells[k]);
    function of(ch) { return all.filter(function (n) { return n.ch === ch; }); }
    function hid(n) { return n.v >= "a" && n.v <= "z"; }
    function other(e, n) { return e.a === n ? e.b : e.a; }

    if (map.length !== ROWS * 2 - 1) bad.push("the text is not eleven lines");
    [[0, 0], [0, COLS - 1], [ROWS - 1, 0], [ROWS - 1, COLS - 1]].forEach(function (p) { if (P.cells[ck(p[0], p[1])]) bad.push("a corner is used"); });
    var inn = of(rc.start ? "S" : "v"), out = of("^");
    if (inn.length !== 1 || inn[0].r !== ROWS - 1) bad.push("the way in is not alone on the bottom row");
    if (out.length !== 1 || out[0].r !== 0) bad.push("the way out is not alone on the top row");
    if (of("L").length !== rc.levels) bad.push("not " + rc.levels + " levels");
    if (of("F").length !== 1) bad.push("not one keep");
    if (bad.length) return bad;

    /* the climb: what the way in reaches with nothing broken, built or shown */
    var got = [inn[0]], ports = of("P");
    function has(n) { return got.indexOf(n) >= 0; }
    for (var grew = true; grew;) {
      grew = false;
      var keyed = got.some(function (n) { return n.ch === "K"; }), kept = got.some(function (n) { return n.ch === "F"; });
      got.slice().forEach(function (n) {
        n.roads.forEach(function (e) {
          var o = other(e, n);
          if (has(o) || e.hid || e.broken || hid(o)) return;
          if (o.ch === "R" || o.ch === "C" || o.ch === "G" || (o.ch === "D" && !keyed) || (o.ch === "X" && !kept)) return;
          got.push(o); grew = true;
        });
        if (n.ch === "P") ports.forEach(function (p) { if (!has(p)) { got.push(p); grew = true; } });
      });
    }
    of("L").concat(of("F"), out).forEach(function (n) {
      if (!has(n)) bad.push(n.ch + " at " + ck(n.r, n.c) + " needs a rock, a curiosity, a bridge, a gate or a secret");
    });

    /* a portal: the end of one road, the pair three cells apart */
    ports.concat(of("Y"), of("W")).forEach(function (n) {
      if (n.roads.length !== 1) bad.push("a portal at " + ck(n.r, n.c) + " is not the end of one road");
    });
    if (ports.length && (ports.length !== 2 || man(ports[0], ports[1]) < 3)) bad.push("the portals are not a pair three cells apart");
    of("Q").forEach(function (n) {
      var want = opts.farPortal ? 1 : 0;
      if (n.roads.length !== want || (want && other(n.roads[0], n).ch !== "Y")) bad.push("the far level is not alone with its portal");
    });
    /* a rock and a curiosity: tapped from a free road, guarding something */
    of("R").concat(of("C")).forEach(function (n) {
      if (n.roads.length < 2) bad.push(n.ch + " at " + ck(n.r, n.c) + " guards nothing");
      if (!n.roads.some(function (e) { return !e.hid && !e.broken && has(other(e, n)); })) bad.push(n.ch + " at " + ck(n.r, n.c) + " cannot be reached");
    });
    /* a bridge: a shortcut between two places already reached */
    P.edges.forEach(function (e) {
      if (!e.broken) return;
      if (!has(e.a) || !has(e.b)) bad.push("a bridge leads somewhere no road does");
      if ("PYW".indexOf(e.a.ch) >= 0 || "PYW".indexOf(e.b.ch) >= 0) bad.push("a bridge touches a portal");
    });
    /* a secret: one holder, never a level shown */
    var groups = {};
    all.forEach(function (n) {
      if (n.v === " ") return;
      var g = groups[n.v.toLowerCase()] || (groups[n.v.toLowerCase()] = { by: [], n: [] });
      if (hid(n)) g.n.push(n); else g.by.push(n);
    });
    P.edges.forEach(function (e) { if (e.v !== " ") (groups[e.v] || (groups[e.v] = { by: [], n: [] })); });
    for (k in groups) {
      var gr = groups[k];
      if (gr.by.length !== 1 || "LC".indexOf(gr.by[0].ch) < 0) bad.push("secret " + k + " has not one level or curiosity holding it");
      gr.n.forEach(function (n) { if (n.ch === "L" || n.ch === "F") bad.push("secret " + k + " hides a level"); });
    }
    return bad;
  }

  function check(maps, veils, opts) {
    var bad = [];
    maps.forEach(function (m, b) { checkOne(b, m, veils[b] || {}, opts || {}).forEach(function (p) { bad.push("board " + (b + 1) + ": " + p); }); });
    return bad;
  }

  /* ── the five boards of a game ─────────────────────────────────────────── */

  var cache = {};
  function make(slug, seed, opts) {
    opts = opts || {};
    var key = slug + "|" + seed + "|" + (opts.farPortal ? 1 : 0);
    if (cache[key]) return cache[key];
    var base = (+seed || 0) * 7919 + hash(slug || ""), maps = [], veils = [], tries = 0;
    for (var b = 0; b < RECIPES.length; b++) {
      var R = rng(base + b * 104729), got = null;
      for (var t = 0; t < TRIES && !got; t++) {
        tries++;
        var one = attempt(RECIPES[b], R, opts);
        if (one && !checkOne(b, one.map, one.veil, opts).length) got = one;
      }
      if (!got) {
        if (typeof console !== "undefined") console.warn("boardgen: no board " + (b + 1) + " for " + key + ", the drawn one stands in");
        got = { map: (opts.farPortal ? DRAWN.maps : noY(DRAWN.maps))[b], veil: DRAWN.veils[b] };
      }
      maps.push(got.map); veils.push(got.veil);
    }
    var text = JSON.stringify([maps, veils]);
    return (cache[key] = { maps: maps, veils: veils, sig: hash(text), tries: tries });
  }

  var api = { make: make, check: check, RECIPES: RECIPES, attempt: attempt, checkOne: checkOne, rng: rng, why: function () { return lastFail; } };
  if (typeof window !== "undefined") window.__BOARDGEN__ = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
