/*
  front-casual — the BOARD: the levels as a board of roads on floating islets
  (lab/mobile-stages.html, F · Board). The route is I · Board of
  lab/map-routes.html, the tiles are the grammar of lab/map-kits.html (bevel),
  the ground, the islets, the clouds and the floaters are the shared map
  library (assets/image/map/, lab/islet-library.html).

  IT IS A SKIN OF THE SHELL'S MAP, like stages.js, and the one a game gets
  with `web.casual.stages.layout: "board"`. The climb — the save, the stars,
  the objectives, the round — stays packages/webshell/levels.js's. What this
  file adds is the board's own GAME, and it is the reason it exists: the map
  is a place to explore and not a list.

    every band     a board of four columns by six rows on its islet's flat
                   top: five levels and a KEEP (the band's sixth), junctions,
                   more than one way out
    locks          a padlock the keep's fall breaks, a door a key opens, a
                   gate that asks for stars
    things         a boulder broken in three taps, a curiosity hiding a
                   portal, a gift house, a treasure, a bonus hexagon, a key
    secrets        three stars on a marked level reveal a road, lay a bridge,
                   show a portal — played as an effect, large, on a dimmed
                   board, the first time the player comes back to the map
    the far level  board 1 shows a level of world 4 standing in a portal,
                   with no road to it; its way in is hidden on world 4
    the fog        clouds over whatever is more than two steps ahead
    the arrival    flown over once, the summit first

  THE BOARD DECIDES WHICH LEVELS ARE OPEN. Its roads, its locks and its keys
  are the rule, so it answers levels.js's `open(n)` (docs/FRONTS.md) and the
  forking road is not consulted. What the player did on it — a boulder
  broken, a chest opened, a key carried, a secret told, the fly-over seen —
  is kept in levels.js's save through `skinState` / `setSkinState`, and
  OPTIONS' erase row takes it with the stars. The board is TEXT (`MAPS`,
  `VEILS`, one character a place and one a road), GENERATED from the game's
  slug and seed (boardgen.js), so the same save reads the same board in every
  build — and a save made on another board is set aside (its `sig`).

  What a chest pays is the shell's: a gift house hands over what a gift box
  does (`Meta.randomReward`, a brick for the tower among its outcomes on a
  game that has one), a treasure what a rich one does, a bonus
  hexagon a ticket, a level's first three stars where nothing hides a tenth
  of a ticket in coins — granted and flown into the wallet like every reward
  (`Meta.fx`). A key is the board's own.

  Every word is a notice (`Notify.say`): a road refused says why, a secret
  says what it did. A level opens the shell's own card.

  The pictures are CONFIG.mapArt (tools/build/build.mjs, THE LEVEL MAP'S
  LIBRARY), keyed by file name, and CONFIG.mapZones says where each islet's
  ground is bare: a board is fitted into it so no level lands on the decor.
*/
(function () {
  "use strict";

  var CZ = window.__CZ__;
  if (!CZ || !CZ.levelled()) return;
  var SPEC = CZ.SPEC.stages || {};
  if (SPEC.layout !== "board") return;

  var W0 = CZ.W, CONFIG = CZ.CONFIG, LV = CZ.LV, MT = CZ.MT, VW = CZ.VW, MENU = CZ.MENU, MODAL = CZ.MODAL;
  var el = CZ.el, opt = CZ.opt, up = CZ.up, $ = CZ.$;
  var ART = CONFIG.mapArt || {}, ZONES = CONFIG.mapZones || {};
  var MAP = SPEC.map || {}, THEME = MAP.theme;
  var GROUND = THEME + "-background" + (MAP.ground ? "-" + MAP.ground : "");
  /* no library shipped: no board, and levels.js draws its own road */
  if (!THEME || !ART[GROUND] || !LV.skinState) return;

  var B = SPEC.board || {};
  var FOG = +opt(B, "fog", 2), SPEED = +opt(B, "speed", 1) || 1;
  var HINT = opt(B, "hint", "clear"), PLAIN = opt(B, "plain", "pulse"), FXMODE = opt(B, "fx", "own");
  var CAMERA = opt(B, "camera", "follow"), INTRO = opt(B, "intro", true);
  var SEED = +opt(SPEC, "seed", 42), PARALLAX = +opt(SPEC, "parallax", 0.4);
  var CLOUDS = opt(SPEC, "clouds", true), COVER_ON = opt(SPEC, "fogCover", true), FLOATS = opt(SPEC, "floats", true);

  /* ── 0. the words ─────────────────────────────────────────────────────── */

  /* Only the board's own. The world, the level, the stages and Play are the
     front's and the shell's. Normal case; `upper` shouts. */
  var TX = {
    en: {
      road: "A hidden road shows", bridge: "A bridge is laid over the gap", hid: "Something was hiding here",
      keep: "The keep falls: its lock breaks", portal: "A portal's way in shows",
      noway: "No road leads here yet", far: "Too far: finish a level near it", stars: "It asks for {n} stars",
      key: "It asks for a key", lock: "Bring the keep down first",
      keepName: "Keep", gotKey: "A key", keys: "Keys"
    },
    fr: {
      road: "Un chemin caché apparaît", bridge: "Un pont se pose sur le vide", hid: "Quelque chose se cachait ici",
      keep: "Le donjon tombe : son verrou saute", portal: "L'entrée d'un portail apparaît",
      noway: "Aucun chemin n'y mène encore", far: "Trop loin : termine un niveau à côté", stars: "Il faut {n} étoiles",
      key: "Il faut une clef", lock: "Fais d'abord tomber le donjon",
      keepName: "Donjon", gotKey: "Une clef", keys: "Clefs"
    }
  };
  function tx(k) { return (TX[W0.Lang.code()] || TX.en)[k]; }

  /* ── 1. the boards, as text ───────────────────────────────────────────── */

  /* One board an islet, from world 1 at the bottom. One character a place,
     one a road:
       S start   o junction   ^ way out   v way in
       L level   F keep   B bonus level   H house (a gift)   T treasure
       K key   D door (a key)   G gate (stars)   X lock (the keep)
       R rock    C curiosity   P portal (two a board)
       Q a FAR level: a level of a later world, whose only road comes from
         Y, its portal — grey and still until W, the portal that leads to
         it, is found and taken on that world
       - |  road      = :  a bridge that is down
     VEILS says what three stars do: a capital on a level (or a curiosity)
     names a group, the same letter in lowercase hides the place or the road
     under it, or builds the bridge that is down there.
     THE BOARDS ARE GENERATED (boardgen.js) from the game's slug and its
     `stages.seed`, and every one keeps the generator's rules: no level and
     no way out behind a rock, a curiosity, a bridge, a gate or a secret; a
     rock or a curiosity guards a reward on an optional branch; a portal ends
     ONE road; a bridge is a shortcut between two places already reached. */
  var GEN = window.__BOARDGEN__.make(CONFIG.slug || "", SEED, { farPortal: true });
  var MAPS = GEN.maps, VEILS = GEN.veils;
  /* the far level stands on board 1 and belongs to world 4 */
  var FAR = { from: 3 };

  /* the tiles' pictograms: one fill each, 24 x 24, in the tile's ink */
  var TI = {
    key: '<path fill-rule="evenodd" d="M7.5 16a4.5 4.5 0 1 1 4.2-6H22v3.2h-2.2V16h-3v-2.8h-5.1A4.5 4.5 0 0 1 7.5 16zm0-2.4a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2z"/>',
    lock: '<path fill-rule="evenodd" d="M7 10V7.5a5 5 0 0 1 10 0V10h.5a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19.5v-7A2.5 2.5 0 0 1 6.5 10zm2.4 0h5.2V7.5a2.6 2.6 0 0 0-5.2 0zM12 13.6a1.6 1.6 0 0 0-.9 2.9V19h1.8v-2.5a1.6 1.6 0 0 0-.9-2.9z"/>',
    lockOpen: '<path fill-rule="evenodd" d="M7 10V6.5a5 5 0 0 1 9.8-1.4l-2.3.7A2.6 2.6 0 0 0 9.4 6.5V10h8.1a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19.5v-7A2.5 2.5 0 0 1 6.5 10zM12 13.6a1.6 1.6 0 0 0-.9 2.9V19h1.8v-2.5a1.6 1.6 0 0 0-.9-2.9z"/>',
    gift: '<path d="M3 8.5h8v3.8H3zM13 8.5h8v3.8h-8zM4.2 13.6H11V21H4.2zM13 13.6h6.8V21H13zM12 8.4C10.4 4.8 6.6 4 6.3 6.2 6 8.3 9.6 8.4 12 8.4zm0 0c1.6-3.6 5.4-4.4 5.7-2.2.3 2.1-3.3 2.2-5.7 2.2z"/>',
    chest: '<path fill-rule="evenodd" d="M3 11.5h7.2v2.8h3.6v-2.8H21v7A2.5 2.5 0 0 1 18.5 21h-13A2.5 2.5 0 0 1 3 18.5zM3 10.2V9.5A5.5 5.5 0 0 1 8.5 4h7A5.5 5.5 0 0 1 21 9.5v.7z"/>',
    jar: '<path d="M8.2 2.5h7.6v2.6l-1.4 1.8c3.4 1.4 5.6 4.4 5.6 8 0 4.1-3.6 7.1-8 7.1s-8-3-8-7.1c0-3.6 2.2-6.6 5.6-8L8.2 5.1z"/>',
    gate: '<path fill-rule="evenodd" d="M3 21.5V11a9 9 0 0 1 18 0v10.5zM11.3 21.5V4.7h1.4v16.8z"/><path d="M12 6.6l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="rgba(0,0,0,.28)"/>',
    gateOpen: '<path fill-rule="evenodd" d="M3 21.5V11a9 9 0 0 1 18 0v10.5zm5.2 0h7.6v-9.6a3.8 3.8 0 0 0-7.6 0z"/>',
    castle: '<path d="M4 21V6h3v3h3V6h4v3h3V6h3v15h-6v-4a2 2 0 0 0-4 0v4z"/>'
  };
  var STARP = '<path d="M32 4l8.6 17.4 19.2 2.8-13.9 13.5 3.3 19.1L32 47.8 14.8 56.8l3.3-19.1L4.2 24.2l19.2-2.8z"/>';
  /* a broken boulder's pebbles, in the road's frame: [along the road, across it, width, which pebble, turn] */
  var PEBBLES = [[-20, -25, 28, 1, -12], [6, -29, 19, 4, 20], [24, -23, 15, 6, 0], [-23, 26, 22, 3, 8], [2, 29, 25, 2, -18], [23, 24, 16, 5, 30]];
  var RATIO = 1056 / 720, COVER = { x: [0.2, 0.8], y: [0.14, 0.78] };
  var GOLD = "#ffe680";

  /* ── 2. small helpers (ES5) ───────────────────────────────────────────── */

  function ext(a, b) { for (var k in b) if (b.hasOwnProperty(k)) a[k] = b[k]; return a; }
  function find(list, fn) { for (var i = 0; i < list.length; i++) if (fn(list[i])) return list[i]; return null; }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function dist(a, b) { return hyp(a.x - b.x, a.y - b.y); }
  function nn(v) { return (v < 10 ? "0" : "") + v; }
  function src(name) { return ART[THEME + "-" + name] || ""; }
  function piece(name) { return ART["piece-" + name] || ""; }
  function isleKey(x) { return x.indexOf("/") < 0 ? THEME + "-islet-" + x : x.replace("/", "-islet-"); }
  function zoneOf(x) { return ZONES[x.indexOf("/") < 0 ? THEME + "-" + x : x.replace("/", "-")] || ""; }
  /* A PORTAL THAT TURNS. The painted piece is an oval: its rim stays as it
     is, and over it the same picture, stretched into a circle, masked to the
     swirl inside the rim and turning — then squashed back into the oval by
     its box — so the vortex spins and the frame does not (board.css). */
  function vortex(s) {
    return '<span class="czm-vx"><i style="background-image:url(' + s + ')"></i></span>';
  }
  function img(s, cls) { return '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + s + '" alt="" draggable="false">'; }
  /* a seeded hash: the clouds and the floaters land where they did in the lab */
  function rnd(n, j) {
    var v = Math.imul((n * 16 + j + SEED * 977) ^ 0x9e3779b9, 0x85ebca6b);
    v ^= v >>> 13; v = Math.imul(v, 0xc2b2ae35);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  }
  function hold(ms) { return new Promise(function (res) { setTimeout(res, ms / SPEED); }); }

  /* ── 3. the five boards and the summit, once ──────────────────────────── */

  var W = null, byN = {};

  function build() {
    if (W) return W;
    var w = { nodes: [], edges: [], secrets: [], regs: [], cells: [] };
    function N(k, x, y, o) { var n = ext({ id: w.nodes.length, k: k, x: Math.round(x), y: Math.round(y) }, o || {}); w.nodes.push(n); return n.id; }
    function E(a, b, o) { var e = ext({ id: w.edges.length, a: a, b: b, k: "road" }, o || {}); w.edges.push(e); return e.id; }
    function SEC(t, of, rev, fx, say) {
      w.secrets.push({ id: w.secrets.length, t: t, of: [].concat(of), nodes: rev.n || [], edges: rev.e || [], opens: rev.open || [], fx: fx, say: say });
    }
    function low(v) { return v >= "a" && v <= "z"; }
    var y = 100, i;
    w.regs[5] = { i: 5, x: 140, y: y, w: 440, h: Math.round(440 * RATIO) }; y += w.regs[5].h + 112;
    for (i = 4; i >= 0; i--) { w.regs[i] = { i: i, x: 0, y: y, w: 720, h: Math.round(720 * RATIO) }; y += w.regs[i].h + 112; }
    w.H = y - 112 + 130;
    var exit = null, far = null, farOut = null;
    MAPS.forEach(function (map, b) {
      var g = w.regs[b], cell = {}, grp = {}, trig = {}, ports = [], locks = [], mine = {};
      var keep = null, entry = null, out = null, r, col;
      function vl(line, ch) { return (VEILS[b][line] || "")[ch] || " "; }
      function gr(ch) { return grp[ch] || (grp[ch] = { n: [], e: [] }); }
      function place1(ch, v, r0, c0) {
        function mk(k, more) {
          return N(k, 180 + c0 * 120, g.y + g.h * (0.2 + r0 * 0.1), ext(ext({ b: b, gc: c0, gr: r0 }, low(v) ? { hid: true } : {}), more || {}));
        }
        var id;
        if (ch === "S") entry = id = mk("dot", { start: true });
        else if (ch === "v") { entry = id = mk("dot"); E(exit, id, { k: "leap" }); }
        else if (ch === "^") out = id = mk("dot");
        else if (ch === "o") id = mk("dot");
        else if (ch === "L") id = mk("level");
        else if (ch === "F") keep = id = mk("level", { fort: true });
        else if (ch === "B") id = mk("bonus", { bn: "B" + (w.nodes.filter(function (m) { return m.k === "bonus"; }).length + 1) });
        else if (ch === "X") { id = mk("gate"); locks.push(id); }
        else if (ch === "H") id = mk("chest");
        else if (ch === "T") id = mk("chest", { big: true });
        else if (ch === "K") id = mk("key");
        else if (ch === "D") id = mk("gate", { need: { keys: 1 } });
        else if (ch === "G") id = mk("gate", { need: { stars: Math.round(b * 6 * 1.6) } });
        else if (ch === "R") id = mk("rock", { hp: 3 });
        else if (ch === "C") id = mk("spot", { hp: 3 });
        else if (ch === "P") { id = mk("portal"); ports.push(id); }
        else if (ch === "Q") far = id = mk("level", { far: true, band: FAR.from });
        else if (ch === "Y") farOut = id = mk("portal", { out: true, farOut: true });
        else if (ch === "W") {
          id = mk("portal", { farIn: true });
          w.nodes[id].to = farOut; w.nodes[farOut].to = id; E(id, farOut, { k: "warp" });
          mine[farOut] = mine[far] = 1;
        }
        cell[r0 + "," + c0] = id; mine[id] = 1;
        if (low(v)) gr(v).n.push(id); else if (v !== " ") trig[v.toLowerCase()] = id;
      }
      for (r = 0; r < 6; r++) for (col = 0; col < 4; col++) {
        var ch = map[r * 2].charAt(col * 2);
        if (ch && ch !== " ") place1(ch, vl(r * 2, col * 2), r, col);
      }
      function way(a, b2, ch, v) {
        if (!ch || ch === " " || a == null || b2 == null) return;
        var e = E(a, b2, ch === "=" || ch === ":" ? { broken: true } : low(v) ? { hid: true } : {});
        if (low(v)) gr(v).e.push(e);
      }
      for (r = 0; r < 6; r++) for (col = 0; col < 3; col++) way(cell[r + "," + col], cell[r + "," + (col + 1)], map[r * 2].charAt(col * 2 + 1), vl(r * 2, col * 2 + 1));
      for (r = 0; r < 5; r++) for (col = 0; col < 4; col++) way(cell[r + "," + col], cell[(r + 1) + "," + col], map[r * 2 + 1].charAt(col * 2), vl(r * 2 + 1, col * 2));
      Object.keys(grp).forEach(function (k) {
        var t = w.nodes[trig[k]];
        var bridge = grp[k].e.some(function (e) { return w.edges[e].broken; });
        var gate = grp[k].n.some(function (i2) { return w.nodes[i2].k === "portal"; });
        SEC(t.k === "spot" ? "done" : "star3", t.id, grp[k], bridge ? "bridge" : gate ? "portal" : t.k === "spot" ? "rise" : "wave",
            bridge ? "bridge" : gate ? "portal" : t.k === "spot" ? "hid" : "road");
      });
      locks.forEach(function (l) { w.nodes[l].need = { node: keep }; });
      if (locks.length) SEC("done", keep, { open: locks }, "bolt", "keep");
      /* the band's five levels are numbered by how far they are from the
         way in; its keep is the sixth. The numbers are levels.js's levels. */
      var seen = {}, q = [entry], n = b * 6, met = 0;
      seen[entry] = 1;
      while (q.length) {
        var at = q.shift(), nd = w.nodes[at];
        nd.met = ++met;
        if (nd.k === "level" && !nd.fort) nd.n = ++n;
        w.edges.forEach(function (e) {
          var o = e.a === at ? e.b : e.b === at ? e.a : -1;
          if (o >= 0 && mine[o] && !seen[o] && (e.k !== "warp" || w.nodes[o].farOut)) { seen[o] = 1; q.push(o); }
        });
      }
      w.nodes[keep].n = b * 6 + 6;
      /* a pair of portals: the blue way in is the one the road reaches first
         from the band's way in, the orange way out the other — whatever their
         order in the text, since a board is read top down and climbed bottom up */
      for (i = 0; i + 1 < ports.length; i += 2) {
        var pa = w.nodes[ports[i]], pb = w.nodes[ports[i + 1]];
        if ((pb.met || 1e9) < (pa.met || 1e9)) { var sw = pa; pa = pb; pb = sw; }
        pa.to = pb.id; pb.to = pa.id; pb.out = true;
        E(pa.id, pb.id, { k: "warp" });
      }
      exit = out;
      for (var cy = 0; cy < 4; cy++) for (var cx = 0; cx < 3; cx++) {
        w.cells.push({ x: 720 * (COVER.x[0] + (COVER.x[1] - COVER.x[0]) * cx / 2), y: g.y + g.h * (COVER.y[0] + (COVER.y[1] - COVER.y[0]) * cy / 3) });
      }
    });
    var sm = w.regs[5], top = N("chest", 360, sm.y + sm.h * 0.42, { b: 5, big: true, trophy: true });
    E(exit, top, { k: "leap" });
    w.cells.push({ x: 360, y: sm.y + sm.h * 0.42 });
    w.adj = w.nodes.map(function () { return []; });
    w.edges.forEach(function (e) { w.adj[e.a].push({ e: e, o: e.b }); w.adj[e.b].push({ e: e, o: e.a }); });
    w.nodes.forEach(function (nd) { if (nd.k === "level") byN[nd.n] = nd; });
    W = w;
    return W;
  }

  /* ── 4. the board on ITS islet ────────────────────────────────────────── */

  /* Every band is laid where its islet's ground is really bare (the zones),
     never over a palm tree, a crystal or the cliff. The grid keeps its shape;
     what moves is its spacing, across and down, and where it stands — the
     widest fit, nearest the middle, first. THE PIECES TAKE THE ROOM THE
     GROUND GIVES: the biggest size that fits comes first (up to 145%, a
     64 px tile drawn at 93), and only an islet with too little bare ground
     draws them at 90% then 82% before any may touch the decor. Measured once
     a session. */
  var placed = false;
  function bare(hex, x, y) {
    if (!hex) return true;
    var cx = Math.floor(x / 36), cy = Math.floor(y / 36);
    if (cx < 0 || cx > 19 || cy < 0 || cy > 29) return false;
    var k = cy * 20 + cx;
    return (parseInt(hex.charAt(k >> 2), 16) >> (3 - (k & 3))) & 1;
  }
  /* what a place covers on the ground, around its centre: a level's stars
     hang under it, a keep and a treasure are bigger */
  function reachOf(n) {
    return n.k === "level" ? (n.fort ? [38, 68, 48] : [34, 36, 46]) : n.k === "chest" && n.big ? [42, 42, 42] : n.k === "dot" ? [14, 14, 14]
      : n.far ? [40, 48, 46] : n.k === "gate" ? [36, 50, 32] : n.k === "rock" || n.k === "spot" ? [31, 31, 44] : n.k === "portal" ? [35, 35, 37] : [31, 31, 33];
  }
  var OFFS = null, COARSE = null, SIZES = null;
  function grids() {
    if (OFFS) return;
    OFFS = [];
    for (var dx = -112; dx <= 112; dx += 8) for (var dy = -144; dy <= 144; dy += 8) OFFS.push([dx, dy]);
    OFFS.sort(function (a, b) { return hyp(a[0], a[1] * 0.8) - hyp(b[0], b[1] * 0.8); });
    COARSE = OFFS.filter(function (o) { return o[0] % 16 === 0 && o[1] % 16 === 0; });
    SIZES = [1.45, 1.3, 1.15, 1.08, 1, 0.9, 0.82].map(function (k) {
      var s = [];
      /* a size up from the old three is searched on a coarser grid (spread
         and place): it is the one most often tried for nothing, and the map
         opens on it */
      var st = k > 1 ? 0.08 : 0.04;
      for (var sx = k > 1 ? 1.6 : 1.12; sx >= (62 * k + 16) / 120 - 1e-9; sx -= st) for (var sy = k > 1 ? 1.5 : 1.08; sy >= (84 * k + 6) / 105.6 - 1e-9; sy -= st) s.push([sx, sy]);
      s.sort(function (p, q) { return Math.min(q[0], q[1] * 1.04) - Math.min(p[0], p[1] * 1.04) || q[0] * q[1] - p[0] * p[1]; });
      return { k: k, s: s };
    });
  }
  var CORNERS = [[0, 0], [-1, -1], [1, -1], [-1, 2], [1, 2], [-1, 0], [1, 0], [0, -1], [0, 2]];
  /* tried tens of thousands of times a board: no allocation in it, and the
     ground read off a table (`ground`) rather than the zone's hex */
  function fits(ns, es, k, sx, sy, dx, dy, ok) {
    var i, j, n, x, y, r, c, ax, ay, bx, by, m;
    for (i = 0; i < ns.length; i++) {
      n = ns[i]; r = n.reach;
      x = 360 + dx + (180 + n.gc * 120 - 360) * sx; y = 475 + dy + (1056 * (0.2 + n.gr * 0.1) - 475) * sy;
      for (j = 0; j < CORNERS.length; j++) {
        c = CORNERS[j];
        if (!ok(x + c[0] * (r[0] * k + 6), y + (c[1] === 2 ? (r[2] * k + 6) : c[1] * (r[1] * k + 6)), j > 0)) return false;
      }
    }
    for (i = 0; i < es.length; i++) {
      n = es[i][0]; ax = 360 + dx + (180 + n.gc * 120 - 360) * sx; ay = 475 + dy + (1056 * (0.2 + n.gr * 0.1) - 475) * sy;
      n = es[i][1]; bx = 360 + dx + (180 + n.gc * 120 - 360) * sx; by = 475 + dy + (1056 * (0.2 + n.gr * 0.1) - 475) * sy;
      m = Math.max(1, Math.round(hyp(bx - ax, by - ay) / 18));
      for (j = 1; j < m; j++) if (!ok(ax + (bx - ax) * j / m, ay + (by - ay) * j / m, false)) return false;
    }
    return true;
  }
  function ground(hex) {
    var g = new Uint8Array(600), i;
    for (i = 0; i < 600; i++) g[i] = hex ? (parseInt(hex.charAt(i >> 2), 16) >> (3 - (i & 3))) & 1 : 1;
    return g;
  }
  function fit(hex, ns, es) {
    grids();
    var gd = ground(hex);
    function at(x, y) {
      if (x < 0 || y < 0 || x >= 720 || y >= 1080) return 0;
      return gd[((y / 36) | 0) * 20 + ((x / 36) | 0)];
    }
    function clean(x, y) { return at(x, y) === 1; }
    /* ...or, a size up, with the rim of a piece (never its middle, never a
       road) allowed half a zone cell over the edge of the bare ground: the
       zones are read cautiously, and a rim on the first tuft of grass is a
       bigger tile the player can read, where a strict fit drew it small */
    function loose(x, y, rim) {
      return at(x, y) === 1 || (rim && (at(x - 18, y) === 1 || at(x + 18, y) === 1 || at(x, y - 18) === 1 || at(x, y + 18) === 1));
    }
    /* the bare ground's extent, and the board's own, so a size and a spread
       that cannot fit anywhere are never tried at a thousand places */
    var zx0 = 720, zx1 = 0, zy0 = 1080, zy1 = 0, x, y;
    for (y = 0; y < 30; y++) for (x = 0; x < 20; x++) if (gd[y * 20 + x]) {
      zx0 = Math.min(zx0, x * 36); zx1 = Math.max(zx1, x * 36 + 36); zy0 = Math.min(zy0, y * 36); zy1 = Math.max(zy1, y * 36 + 36);
    }
    var c0 = 9, c1 = -9, r0 = 9, r1 = -9, rx = 0, ry = 0;
    ns.forEach(function (n) {
      var r = n.reach = reachOf(n);
      c0 = Math.min(c0, n.gc); c1 = Math.max(c1, n.gc); r0 = Math.min(r0, n.gr); r1 = Math.max(r1, n.gr);
      rx = Math.max(rx, r[0]); ry = Math.max(ry, r[1] + r[2]);
    });
    for (var a = 0; a < SIZES.length; a++) for (var pass = 0; pass < 2; pass++) for (var b = 0; b < SIZES[a].s.length; b++) {
      var s = SIZES[a].s[b], k = SIZES[a].k, test = pass ? loose : clean, slack = pass ? 36 : 0;
      if ((c1 - c0) * 120 * s[0] + 2 * (rx * k + 6) > zx1 - zx0 + slack || (r1 - r0) * 105.6 * s[1] + ry * k + 12 > zy1 - zy0 + slack) continue;
      var offs = k > 1 ? COARSE : OFFS;
      for (var c = 0; c < offs.length; c++) {
        var o = offs[c];
        if (fits(ns, es, k, s[0], s[1], o[0], o[1], test)) return { k: k, sx: s[0], sy: s[1], dx: o[0], dy: o[1], ok: true };
      }
    }
    /* nowhere clean: the placement that leaves the fewest points on the decor, at the smallest size */
    var best = null, last = SIZES[SIZES.length - 1], tight = last.s.slice(-4);
    tight.forEach(function (s) {
      OFFS.forEach(function (o) {
        var off = 0;
        fits(ns, es, last.k, s[0], s[1], o[0], o[1], function (x, y) { if (!clean(x, y)) off++; return true; });
        if (!best || off < best.off) best = { k: last.k, sx: s[0], sy: s[1], dx: o[0], dy: o[1], off: off };
      });
    });
    return best;
  }
  function place() {
    if (placed) return;
    placed = true;
    var isles = MAP.islets || [];
    for (var b = 0; b < 5; b++) {
      var g = W.regs[b];
      var ns = W.nodes.filter(function (n) { return n.b === b && n.gc != null; });
      var es = W.edges.filter(function (e) { return e.k !== "leap" && e.k !== "warp" && node(e.a).b === b && node(e.b).b === b; })
                      .map(function (e) { return [node(e.a), node(e.b)]; });
      var f = fit(zoneOf(isles[b] || ""), ns, es);
      ns.forEach(function (n) {
        n.zk = f.k;
        n.x = Math.round(g.x + 360 + f.dx + (180 + n.gc * 120 - 360) * f.sx);
        n.y = Math.round(g.y + 475 + f.dy + (1056 * (0.2 + n.gr * 0.1) - 475) * f.sy);
      });
    }
    /* the summit's treasure, on the bare ground nearest the middle of its islet */
    var sm = W.regs[5], top = find(W.nodes, function (n) { return n.b === 5; }), hex = zoneOf(MAP.summit || "summit"), k = sm.w / 720;
    grids();
    var spot = find(OFFS, function (o) {
      return [[0, 0], [-46, -46], [46, -46], [-46, 46], [46, 46]].every(function (p) { return bare(hex, 360 + o[0] + p[0], 444 + o[1] + p[1]); });
    }) || [0, 0];
    top.x = Math.round(sm.x + (360 + spot[0]) * k); top.y = Math.round(sm.y + (444 + spot[1]) * k);
    W.edges.forEach(function (e) { if (e.k === "leap") { var a = node(e.a), b2 = node(e.b); e.c = (a.x + b2.x < 720 ? 1 : -1) * 70; } });
  }

  /* ── 5. what the player did on it ─────────────────────────────────────── */

  /* S is the save (levels.js keeps it); T is what only lives on screen.
     `st` is the stars the board has SHOWN each level with: a level the
     player has since earned more on plays its beat on the way back. */
  var S = null, held = null;
  var T = { stars: {}, fresh: {}, pop: null, busy: false, seen: {} };
  function blank() { return { sig: GEN.sig, done: {}, rev: {}, built: {}, fired: {}, shown: {}, hp: {}, st: {}, keys: 0, me: null, flown: 0 }; }
  function load() {
    build();
    var s = LV.skinState();
    if (S && s === held) return;
    held = s;
    S = blank();
    /* what was done on ANOTHER board (an older generator, another seed) is
       not this one's: its ids name other places, so the board starts afresh */
    if (s && typeof s === "object" && s.sig === GEN.sig) for (var k in S) if (S.hasOwnProperty(k) && s[k] != null) S[k] = s[k];
    /* a secret whose effect was cut short is still the player's */
    W.secrets.forEach(function (sc) { if (S.fired[sc.id] && !S.shown[sc.id]) reveal(sc); });
  }
  function keep() { LV.setSkinState(S); held = S; }
  function realStars() {
    var out = {};
    W.nodes.forEach(function (n) { if (n.k === "level") out[n.id] = LV.starsOf(n.n); });
    return out;
  }

  /* ── 6. the rules (those of the routes lab) ───────────────────────────── */

  function node(i) { return W.nodes[i]; }
  function knownN(n) { return !n.hid || !!S.rev["n" + n.id]; }
  function knownE(e) { return (!e.hid || !!S.rev["e" + e.id]) && knownN(node(e.a)) && knownN(node(e.b)); }
  function passE(e) { return knownE(e) && (!e.broken || !!S.built[e.id]); }
  function open(n) { return n.k === "level" ? T.stars[n.id] > 0 : !!S.done[n.id]; }
  function total() { var t = 0; for (var k in T.stars) if (T.stars.hasOwnProperty(k)) t += T.stars[k]; return t; }
  /* A portal's WAY OUT is reached through its way in and by nothing else. The
     keep (or the far level) standing past it is no road to it: holding stars
     — a level started out of order under the dev force, a save whose board
     was set aside by its `sig` — it would make the way out a door the pawn
     has no way to, and the pawn would land on it from nowhere. Its pair
     taken (`open`), it is a door both ways. */
  function reach(n) {
    if (!knownN(n)) return false;
    if (n.out) return open(n);
    return !!n.start || W.adj[n.id].some(function (l) { return passE(l.e) && open(node(l.o)); });
  }
  function needOk(n) {
    return !n.need || (n.need.node != null ? open(node(n.need.node)) : n.need.stars ? total() >= n.need.stars : S.keys >= n.need.keys);
  }
  function nearOpen(n) {
    return W.nodes.some(function (m) { return m.id !== n.id && knownN(m) && (m.start || open(m)) && dist(m, n) < 300; });
  }
  function start() { return find(W.nodes, function (n) { return n.start; }); }
  /* a junction is passed as soon as a road reaches it */
  function walkDots() {
    for (var more = true; more;) {
      more = false;
      W.nodes.forEach(function (n) { if (n.k === "dot" && !S.done[n.id] && reach(n)) { S.done[n.id] = 1; more = true; } });
    }
  }
  /* what the fog lets through: FOG steps past everything open, one more past
     a three-star level */
  function see() {
    walkDots();
    T.seen = {};
    if (!FOG) return;
    var best = {}, q = [];
    W.nodes.forEach(function (n) { if (knownN(n) && (n.start || open(n))) { best[n.id] = FOG + (T.stars[n.id] === 3 ? 1 : 0); q.push(n.id); } });
    while (q.length) {
      var i = q.shift(), b = best[i];
      T.seen[i] = true;
      if (b > 0) W.adj[i].forEach(function (l) { if (passE(l.e) && !(best[l.o] >= b - 1)) { best[l.o] = b - 1; q.push(l.o); } });
    }
  }
  function reveal(s) {
    s.nodes.forEach(function (i) { S.rev["n" + i] = T.fresh["n" + i] = 1; });
    s.edges.forEach(function (i) { S.rev["e" + i] = T.fresh["e" + i] = 1; if (W.edges[i].broken) S.built[i] = 1; });
    s.opens.forEach(function (i) { S.done[i] = 1; });
    S.shown[s.id] = 1;
  }

  /* THE SHELL ASKS: is level n open? (levels.js, isOpen). Read with the
     stars the save holds now, whatever the screen is still showing. */
  function levelOpen(n) {
    build();
    var nd = byN[n];
    if (!nd) return null;
    load();
    var shown = T.stars;
    T.stars = realStars();
    walkDots();
    var ok = knownN(nd) && (T.stars[nd.id] > 0 || reach(nd));
    T.stars = shown;
    return ok;
  }

  /* ── 7. the screen ────────────────────────────────────────────────────── */

  var box = null, sc = null, world = null, roads = null, nodes = null, fogl = null, veil = null, fxl = null, flash = null;
  var pawn = null, sky = null, sub = null, title = null, starPill = null, keyPill = null, homeBtn = null;
  var gen = 0, flying = false, skip = false;
  var alive = null, shines = null, drifts = [], fogs = [], fogEls = {};

  function buildView() {
    build();
    place();
    box = el("div", "cz-view czm"); box.id = "cz-map";
    sc = el("div", "cz-scroll czm-scroll");
    var pad = el("div", "czm-pad");
    pad.style.setProperty("--fog", MAP.fog || "236,243,255");
    pad.style.setProperty("--shade", MAP.shade || "10,40,90");
    sky = el("div", "czm-sky");
    sky.style.backgroundImage = "url(" + ART[GROUND] + ")";
    pad.appendChild(sky);

    /* the islets, the clouds sailing past and the floaters */
    var isles = (MAP.islets || []).concat(MAP.summit || "summit"), h = "";
    /* SIX LAYERS SAIL, and nothing in them moves on its own: the clouds, then
       the crumbs of the left and of the right, behind the islets and in front
       (board.css, .czm-drift) */
    var bk = ["", "", ""], fr = ["", "", ""];
    W.regs.forEach(function (g) {
      h += '<canvas class="czm-isd"></canvas>';
    });
    W.regs.forEach(function (g) {
      h += '<img class="czm-isle" src="' + (ART[isleKey(isles[g.i] || "")] || "") + '" alt="" draggable="false" style="left:' + g.x + "px;top:" + g.y + "px;width:" + g.w + "px;height:" + g.h + 'px">';
    });
    var nc = +MAP.clouds || 0, wide = nc - 3, spin = +MAP.spin || 9, cloud = MAP.cloud || "cloud";
    function twist(n) { return "scaleX(" + (rnd(n, 4) < 0.5 ? -1 : 1) + ") rotate(" + Math.round((rnd(n, 5) - 0.5) * 2 * spin) + "deg)"; }
    var j, n;
    if (CLOUDS && nc > 3) for (j = 0, n = Math.ceil((W.H + 1400) / 430); j < n; j++) {
      var side = j % 2, a = 500 + j * 2, b2 = 900 + j * 2;
      bk[0] += '<img src="' + src(cloud + "-" + nn(wide + 1 + Math.floor(rnd(a, 0) * 3))) + '" alt="" draggable="false" style="left:' +
        Math.round(side ? 400 + rnd(a, 1) * 200 : 10 + rnd(a, 1) * 200) + "px;top:" + Math.round(j * 430 - 700 + rnd(a, 2) * 200) +
        "px;width:" + Math.round(110 + rnd(a, 3) * 150) + "px;transform:" + twist(a) + '">';
      if (j % 2 === 0) fr[0] += '<img src="' + src(cloud + "-" + nn(1 + Math.floor(rnd(b2, 0) * wide))) + '" alt="" draggable="false" style="left:' +
        Math.round(((j / 2) % 2 ? 560 : -210) + rnd(b2, 1) * 50) + "px;top:" + Math.round(j * 430 + 300 + rnd(b2, 2) * 220) +
        "px;width:" + Math.round(240 + rnd(b2, 3) * 180) + "px;transform:" + twist(b2) + '">';
    }
    var crumbs = [], fl = MAP.floats || {};
    Object.keys(fl).forEach(function (f) { for (var i = 1; i <= fl[f]; i++) crumbs.push("float-" + f + "-" + nn(i)); });
    if (FLOATS && crumbs.length) for (j = 0, n = Math.ceil((W.H + 1400) / 300); j < n; j++) {
      var sd = j % 2;
      bk[1 + sd] += '<img class="czm-fl" src="' + src(crumbs[(j * 7) % crumbs.length]) + '" alt="" draggable="false" style="left:' +
        (sd ? 30 + (j * 71) % 120 : 560 + (j * 71) % 100) + "px;top:" + (j * 300 - 560 + (j * 83) % 140) + "px;width:" + (50 + (j * 29) % 40) + 'px">';
      if (j % 3 !== 1) continue;
      /* every islet of the library hangs in the air: the big crumbs pass in front */
      fr[1 + sd] += '<img class="czm-fl" src="' + src(crumbs[(j * 7 + 4) % crumbs.length]) + '" alt="" draggable="false" style="left:' +
        (sd ? 610 + (j * 13) % 40 : -24 + (j * 13) % 40) + "px;top:" + (j * 300 + 120 + (j * 47) % 160) + "px;width:" + (96 + (j * 31) % 44) + 'px">';
    }
    function sail(list, cls, k) {
      list.forEach(function (html, i) {
        if (!html) return;
        var d = el("div", "czm-drift " + cls + " czm-g" + i, html);
        drifts.push({ n: d, k: k });
        pad.appendChild(d);
      });
    }
    sail(bk, "czm-back", 0.55);
    world = el("div", "czm-world czm-h-" + HINT, h);
    world.style.height = W.H + "px";
    var sds = world.querySelectorAll(".czm-isd");
    [].forEach.call(world.querySelectorAll(".czm-isle"), function (im, i) { shadow(im, sds[i], W.regs[i]); });
    roads = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    roads.setAttribute("class", "czm-roads");
    roads.setAttribute("width", "720"); roads.setAttribute("height", String(W.H));
    roads.setAttribute("viewBox", "0 0 720 " + W.H);
    world.appendChild(roads);
    nodes = el("div", "czm-nodes"); world.appendChild(nodes);
    /* what turns or twinkles on the tiles, and the gleam of the gold ones */
    alive = el("div", "czm-nodes czm-alive"); world.appendChild(alive);
    shines = el("div", "czm-nodes czm-alive"); world.appendChild(shines);
    if (opt(SPEC, "marker", true)) {
      var face = CZ.art("characterHappy");
      pawn = el("div", "czm-me", "<i>" + (face ? img(face) : "") + "</i>");
      world.appendChild(pawn);
    }
    fogl = el("div", "czm-fogl"); world.appendChild(fogl);
    fogs = [0, 1].map(function (i) { var f = el("div", "czm-fogg czm-g" + i); fogl.appendChild(f); return f; });
    veil = el("div", "czm-veil"); world.appendChild(veil);
    fxl = el("div", "czm-fx"); world.appendChild(fxl);
    pad.appendChild(world);
    sail(fr, "czm-front", -0.6);
    sc.appendChild(pad);
    box.appendChild(sc);
    flash = el("div", "czm-flash"); box.appendChild(flash);

    /* THE HEADER: where the player is, and nothing else — the world and the
       screen's name have the whole line */
    box.appendChild(el("div", "cz-topfade czm-fade"));
    var head = el("div", "cz-head czm-head");
    var h1 = el("h1");
    sub = el("small"); title = document.createTextNode("");
    h1.appendChild(sub); h1.appendChild(title);
    head.appendChild(h1);
    box.appendChild(head);

    /* THE FOOT BAR, in the top bar's glass (kit.css): the board's stars and
       the keys carried on the left, the way home in the bottom-right corner —
       where a room's own bar carries it (topbar.js, `foot`) */
    var bar = el("div", "czm-bar");
    starPill = el("span", "cz-gpill kb");
    bar.appendChild(starPill);
    keyPill = el("span", "cz-gpill kb");
    bar.appendChild(keyPill);
    var home = CZ.button({ kind: "ico", role: "home", cls: "czb-glass", pic: MENU.bicon("home") });
    home.node.addEventListener("click", function () { VW.home(); });
    homeBtn = home.node;
    bar.appendChild(homeBtn);
    box.appendChild(bar);

    nodes.addEventListener("click", onTap);
    if (!TIMELINE) sc.addEventListener("scroll", parallax, { passive: true });
    sc.addEventListener("scroll", moving, { passive: true });
    window.addEventListener("resize", function () { if (sc.clientHeight) parallax(); });
    sc.addEventListener("wheel", function () { if (flying) skip = true; }, { passive: true });
    sc.addEventListener("pointerdown", function () { if (flying) skip = true; });
    $("frame").appendChild(box);
  }

  var TIMELINE = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()"));

  /* A MOVING BOARD IS PICTURES SLIDING, and nothing else. What a phone's GPU
     pays for on every frame is a surface drawn apart and laid back on the
     screen — a filter or a rounded clip over something animated — and the
     gleam of a gold tile is one each. So they only exist at rest, on the gold
     tiles on screen: the first scroll event empties their layer, and it fills
     again a moment after the last. The drifting layers hold still meanwhile
     (board.css, czm-moving), and no tile is drawn again for any of it. */
  var still = 0;
  function moving() {
    if (still) clearTimeout(still);
    else { shines.textContent = ""; box.classList.add("czm-moving"); }
    still = setTimeout(function () { still = 0; box.classList.remove("czm-moving"); gleam(); }, 260);
  }
  function gleam() {
    if (still || !shines) return;
    shines.textContent = "";
    var top = sc.scrollTop - padTop() - 60, end = top + sc.clientHeight + 120;
    [].forEach.call(nodes.querySelectorAll(".czm-t-gold:not(.czm-pc)"), function (d) {
      var y = parseFloat(d.style.top);
      if (y < top || y > end) return;
      var g = el("span", d.className.replace(/ czm-(new|pop|nope)\b/g, ""), '<span class="czm-sh"><span class="czm-fill"><i class="czm-sn"></i></span></span>');
      /* the figure again, over the gleam that passes behind it */
      var ct = d.querySelector(".czm-ct");
      if (ct) g.appendChild(ct.cloneNode(true));
      g.style.cssText = d.style.cssText;
      shines.appendChild(g);
    });
  }

  /* An islet's shadow, far under it: drawn ONCE, a quarter of the size, since
     it is a blur. As a CSS filter it was blurred again with every strip of the
     islet that came on screen. */
  function shadow(im, cv, g) {
    var K = 0.25, PAD = 60;
    function go() {
      if (!im.naturalWidth) return;
      cv.width = Math.round((g.w + 2 * PAD) * K); cv.height = Math.round((g.h + 2 * PAD) * K);
      cv.style.cssText = "left:" + (g.x - PAD) + "px;top:" + (g.y - PAD) + "px;width:" + (g.w + 2 * PAD) + "px;height:" + (g.h + 2 * PAD) + "px";
      var c = cv.getContext("2d");
      /* only the shadow lands on the canvas: the islet is drawn off its left */
      c.shadowColor = "rgba(" + (MAP.shade || "10,40,90") + ",.45)";
      c.shadowBlur = 36 * K; c.shadowOffsetX = cv.width; c.shadowOffsetY = 26 * K;
      c.drawImage(im, PAD * K - cv.width, PAD * K, g.w * K, g.h * K);
    }
    if (im.complete && im.naturalWidth) go(); else im.addEventListener("load", go);
  }

  /* THE PARALLAX'S DISTANCES, for the whole climb: the ground slides slower
     than the islets hanging over it, the clouds behind slower still, the
     clouds in front pass faster. The scroll timeline (board.css) moves each
     layer from 0 to its distance as the board goes from its top to its foot;
     the ground reaches up by its own distance, so it is never short of
     picture at the top. Measured once the board is on screen. */
  var parMax = -1;
  function depth() {
    var max = Math.max(0, sc.scrollHeight - sc.clientHeight);
    if (max === parMax) return;
    parMax = max;
    var y = Math.round(max * PARALLAX);
    sky.style.top = -y + "px";
    sky.style.backgroundPositionY = y + "px";
    sky.style.setProperty("--czm-par", y + "px");
    drifts.forEach(function (d) { d.n.style.setProperty("--czm-par", Math.round(y * d.k) + "px"); });
  }
  /* ...and, with no scroll timeline, the same moves from the scroll event:
     transforms of layers of their own, never a repaint */
  function parallax() {
    depth();
    if (TIMELINE) return;
    var y = sc.scrollTop * PARALLAX;
    sky.style.transform = "translateY(" + Math.round(y) + "px)";
    drifts.forEach(function (d) { d.n.style.transform = "translateY(" + Math.round(y * d.k) + "px)"; });
  }

  /* ── 8. the board's own layers, rewritten on every change ─────────────── */

  function path(a, b, c) {
    if (!c) return "M" + a.x + " " + a.y + "L" + b.x + " " + b.y;
    var dx = b.x - a.x, dy = b.y - a.y, l = hyp(dx, dy) || 1;
    return "M" + a.x + " " + a.y + "Q" + Math.round((a.x + b.x) / 2 - dy / l * c) + " " + Math.round((a.y + b.y) / 2 + dx / l * c) + " " + b.x + " " + b.y;
  }
  function svgI(k) { return '<svg viewBox="0 0 24 24">' + TI[k] + "</svg>"; }
  /* its hard shadow is a second star under it, and not a filter */
  var STARS = STARP.replace("<path", '<path class="czm-ds" transform="translate(0 18)"');
  function starSvg(on) { return '<svg class="czm-star' + (on ? " czm-lit" : "") + '" viewBox="0 0 64 64">' + STARS + STARP + "</svg>"; }

  function vis(n) {
    return !FOG || (n.k === "spot" || n.far || n.farOut ? W.nodes.some(function (m) { return T.seen[m.id] && dist(m, n) < 300; }) : !!T.seen[n.id]);
  }
  function mist(n) {
    return !!FOG && n.k !== "spot" && !n.far && !n.farOut && knownN(n) && !T.seen[n.id] && W.adj[n.id].some(function (l) { return knownE(l.e) && T.seen[l.o]; });
  }
  /* a tile's state, the three of the grammar: unknown, known, gold */
  function ts(n) {
    var op = open(n);
    if (n.k === "level") return op ? (T.stars[n.id] === 3 ? "gold" : "known") : (n.far || reach(n)) ? "known" : "unknown";
    if (n.k === "dot") return S.done[n.id] ? "known" : "unknown";
    if (n.k === "spot") return op ? "gold" : "known";
    if (n.k === "portal") return op || reach(n) ? "known" : "unknown";
    return op ? "gold" : reach(n) ? "known" : "unknown";
  }

  function draw() {
    if (!world) return;
    var waiting = {};
    W.secrets.forEach(function (s) { if (s.t === "star3" && !S.fired[s.id]) s.of.forEach(function (i) { waiting[i] = 1; }); });
    var stU = "", stR = "", over = "", under = "", h = "", mv = "";
    /* everything drawn, as discs: no cloud of the cover may lie on one */
    var shown = [];
    function mark(x, y, r) { shown.push({ x: x, y: y, r: r }); }
    W.edges.forEach(function (e) {
      var a = node(e.a), b = node(e.b), k = knownE(e), d = path(a, b, e.c);
      if (!k) return;
      if (!(vis(a) || mist(a)) || !(vis(b) || mist(b)) || (!vis(a) && !vis(b))) return;
      /* a portal has no line: its point is to go where no road leads */
      if (e.k === "warp") return;
      for (var q = 1, m = Math.max(2, Math.round(dist(a, b) / 40)); q < m; q++) mark(a.x + (b.x - a.x) * q / m, a.y + (b.y - a.y) * q / m, 12);
      /* four kinds of road: faint dots toward the unknown (a bridge still
         down included), a road (a bridge laid included), the road a secret
         reveals drawing itself in, and the bold leap between islets */
      var fresh = T.fresh["e" + e.id];
      if (e.k === "leap") over += '<path class="czm-lu" d="' + d + '"/><path class="czm-lp" d="' + d + '"/>';
      else if ((e.broken && !S.built[e.id]) || ts(a) === "unknown" || ts(b) === "unknown") under += '<path class="czm-unk" d="' + d + '"/>';
      else if (fresh) over += '<path class="czm-u czm-in" d="' + d + '"/><path class="czm-r czm-in" d="' + d + '"/><path class="czm-ink" pathLength="1" d="' + d + '"/>';
      else { stU += d; stR += d; }
    });
    roads.innerHTML = under + '<path class="czm-u" d="' + stU + '"/><path class="czm-r" d="' + stR + '"/>' + over;

    W.nodes.forEach(function (n) {
      if (!knownN(n)) return;
      var at = ' style="left:' + n.x + "px;top:" + n.y + "px;" + (n.zk && n.zk !== 1 ? "transform:scale(" + n.zk + ");" : "") + '"', pos = at + ' data-i="' + n.id + '"';
      var face = '<span class="czm-sh"><span class="czm-fill"></span></span>';
      var rr = reachOf(n);
      if (vis(n) || mist(n)) mark(n.x, n.y, Math.max(rr[0], rr[1], rr[2]) * (n.zk || 1));
      if (!vis(n)) {
        if (mist(n)) h +='<span class="czm-nd czm-bt czm-dia czm-t-unknown"' + pos + ">" + face + '<span class="czm-ct">?</span></span>';
        return;
      }
      if (n.trophy) {
        /* the summit: the shell's own trophy, the endless run behind it */
        h += '<button type="button" class="czm-nd czm-trophy' + (open(n) ? " czm-done" : reach(n) ? " czm-can" : "") + '"' + pos + ">" +
          (CZ.shellArt("trophy") ? img(CZ.shellArt("trophy")) : MENU.icon("trophy")) + "</button>";
        return;
      }
      var s3 = ts(n), cls = ["czm-nd", "czm-bt", "czm-t-" + s3], stn = T.stars[n.id] || 0, inner = "";
      if (T.fresh["n" + n.id]) cls.push("czm-new");
      if (T.pop === n.id) cls.push("czm-pop");
      if (n.k === "rock" || n.k === "portal") {
        cls.push("czm-pc");
        if (n.k === "rock" && s3 === "gold") {
          /* broken: pebbles along both edges of the road through it */
          var lk = find(W.adj[n.id], function (l) { return l.e.k !== "leap"; });
          var o = lk ? node(lk.o) : { x: n.x, y: n.y - 1 }, an = Math.atan2(o.y - n.y, o.x - n.x), ux = Math.cos(an), uy = Math.sin(an);
          inner = PEBBLES.map(function (p) {
            return '<img class="czm-pb" src="' + piece("pebble-" + p[3]) + '" alt="" style="left:' + (32 + p[0] * ux - p[1] * uy - p[2] / 2).toFixed(1) +
              "px;top:" + (32 + p[0] * uy + p[1] * ux - p[2] / 2).toFixed(1) + "px;width:" + p[2] + "px;rotate:" + p[4] + 'deg">';
          }).join("");
        } else if (n.k === "rock") {
          var left = s3 === "known" ? (S.hp[n.id] != null ? S.hp[n.id] : n.hp) : n.hp;
          inner = img(piece("boulder-" + Math.min(3, Math.max(1, n.hp + 1 - left))));
        } else {
          var door = piece(n.out ? "portal-orange" : "portal-blue");
          inner = img(door);
          /* out of reach it is grey and still: it is not working yet */
          if (s3 !== "unknown") mv += '<span class="czm-nd czm-bt czm-pc' + (T.fresh["n" + n.id] ? " czm-new" : "") + '"' + at + ">" + vortex(door) + "</span>";
        }
      } else {
        var lvl = n.k === "level", shape = n.fort ? "czm-cas" : n.k === "bonus" ? "czm-hex" : n.k === "dot" ? "czm-dia czm-jn" : "czm-dia";
        cls.push.apply(cls, shape.split(" "));
        if (lvl) cls.push("czm-st-" + (s3 === "known" ? Math.min(2, stn) : 0));
        var ct = "", tag = "";
        if (n.k !== "dot") {
          if (s3 === "unknown") ct = "?";
          else if (lvl) ct = n.n;
          else if (n.k === "bonus") ct = n.bn;
          else if (n.k === "key") ct = svgI("key");
          else if (n.k === "chest") ct = svgI(n.big ? "chest" : "gift");
          else if (n.k === "spot") ct = svgI("jar");
          else if (n.k === "gate") ct = svgI(n.need && n.need.stars ? (s3 === "gold" ? "gateOpen" : "gate") : s3 === "gold" ? "lockOpen" : "lock");
        }
        /* the far level, out of reach: a padlock and the world its way in
           hides on, in the stars' slot (docs/FRONTS.md, the board) */
        if (lvl && s3 !== "unknown") { for (var i = 0; i < 3; i++) tag += starSvg(i < (s3 === "gold" ? 3 : stn)); }
        else if (s3 === "known" && n.k === "gate" && n.need) {
          tag = '<span class="czm-pill">' + (n.need.node != null ? svgI("castle") : n.need.stars ? n.need.stars + '<svg viewBox="0 0 64 64">' + STARP + "</svg>" : svgI("key")) + "</span>";
        }
        inner = face + (ct !== "" ? '<span class="czm-ct">' + ct + "</span>" : "") + (tag ? '<span class="czm-tag">' + tag + "</span>" : "");
        if (lvl && waiting[n.id]) mv += '<span class="czm-nd czm-bt"' + at + '><span class="czm-sp"></span></span>';
      }
      h += '<button type="button" class="' + cls.join(" ") + '"' + pos + ">" + inner + "</button>";
    });
    nodes.innerHTML = h;
    alive.innerHTML = mv;
    gleam();

    /* the cover: three of the library's clouds a cell, over a haze */
    var nc = +MAP.clouds || 0, wide = nc - 3, spin = +MAP.spin || 9, cloud = MAP.cloud || "cloud", pics = CLOUDS && nc > 3;
    function twist(k) { return "scaleX(" + (rnd(k, 4) < 0.5 ? -1 : 1) + ") rotate(" + Math.round((rnd(k, 5) - 0.5) * 2 * spin) + "deg)"; }
    /* a cell's three clouds, in its 350 px box: centre and width */
    var PUFFS = [[120, 110, 300], [235, 180, 300], [150, 250, 280]];
    function puffsOf(i) {
      return PUFFS.map(function (p, j) {
        var k = i * 3 + j;
        return { k: k, l: Math.round(p[0] + (rnd(k, 1) - 0.5) * 70), t: Math.round(p[1] + (rnd(k, 2) - 0.5) * 50), w: Math.round(p[2] * (0.6 + rnd(k, 3) * 0.75)) };
      });
    }
    function puff(q) {
      return '<img src="' + src(cloud + "-" + nn(1 + Math.floor(rnd(q.k, 0) * wide))) + '" alt="" draggable="false" style="left:' +
        q.l + "px;top:" + q.t + "px;width:" + q.w + "px;transform:" + twist(q.k) + '">';
    }
    /* Does the cell's cover lie on something drawn? The haze is a disc, a
       cloud an ellipse as tall as the tallest of the library's (0.8 of its
       width), both widened by the drift. A cell is judged by what its clouds
       REACH, not by its centre: they spread a good 250 px around it, and a
       cell left fogged beside a lifted one buried the level, the bonus or
       the road standing between the two. */
    function buries(c, i) {
      var ps = pics ? puffsOf(i) : [];
      return shown.some(function (p) {
        if (hyp(p.x - c.x, p.y - c.y) < 140 + p.r) return true;
        return ps.some(function (q) {
          var a = q.w / 2 + 14 + p.r, b = q.w * 0.4 + 14 + p.r, dx = p.x - (c.x - 175 + q.l), dy = p.y - (c.y - 175 + q.t);
          return dx * dx / (a * a) + dy * dy / (b * b) < 1;
        });
      });
    }
    if (COVER_ON) W.cells.forEach(function (c, i) {
      /* the far level and its portal lift the cloud over them as soon as they
         show: they are there to be SEEN out of reach */
      var fg = !!FOG && !W.nodes.some(function (n) { return (T.seen[n.id] || ((n.far || n.farOut) && knownN(n) && vis(n))) && dist(n, c) < 178; }) && !buries(c, i);
      /* a cell is made once and lifted once: the cover is the heaviest thing
         the board draws, and a level won changes three cells of it */
      var was = fogEls[i];
      if (fg && !was) {
        was = fogEls[i] = el("i", "czm-fog", pics ? puffsOf(i).map(puff).join("") : "");
        was.style.left = Math.round(c.x) + "px"; was.style.top = Math.round(c.y) + "px";
        fogs[i % 2].appendChild(was);
      } else if (!fg && was) {
        delete fogEls[i];
        was.classList.add("czm-lift");
        setTimeout(function () { if (was.parentNode) was.parentNode.removeChild(was); }, 1050);
      }
    });

    var me = S.me != null ? node(S.me) : start();
    if (pawn) { var z = me.zk || 1; pawn.style.left = me.x - 30 * z + "px"; pawn.style.top = me.y - 40 * z + "px"; }
    words();
    T.fresh = {}; T.pop = null;
  }

  /* the header (where the pawn stands) and the foot bar (the stars, the keys) */
  function words() {
    if (!box) return;
    var me = S.me != null ? node(S.me) : start(), b = Math.min(4, me.b);
    var f = LV.info(b * 6 + 1);
    sub.textContent = up(CZ.t("world") + " " + (b + 1) + " · " + (f ? f.bandName : ""));
    title.nodeValue = up(CZ.t("stages"));
    homeBtn.setAttribute("aria-label", LV.text("home"));
    var star = CZ.shellArt("star");
    starPill.innerHTML = (star ? img(star) : MENU.icon("star")) + "<b>" + LV.total() + "/" + LV.max() + "</b>";
    keyPill.innerHTML = img(piece("key")) + "<b>" + S.keys + "</b>";
    keyPill.setAttribute("aria-label", tx("keys") + " " + S.keys);
  }

  /* ── 9. effects, large and a second long, on a board dimmed for them ──── */

  function fxEl(cls, x, y) { var d = el("div", "czm-x " + cls); d.style.left = x + "px"; d.style.top = y + "px"; fxl.appendChild(d); return d; }
  function anim(d, kf, ms, o) {
    var a = d.animate(kf, ext({ duration: ms / SPEED, easing: "ease-out", fill: "both" }, o || {}));
    return a.finished ? a.finished : new Promise(function (res) { a.onfinish = res; });
  }
  function shake(ms) {
    world.animate([{ translate: "0 0" }, { translate: "-11px 5px" }, { translate: "10px -6px" }, { translate: "-8px 4px" },
                   { translate: "7px -3px" }, { translate: "-4px 2px" }, { translate: "0 0" }], { duration: (ms || 520) / SPEED });
  }
  function float(n, html) {
    var d = fxEl("czm-float", n.x, n.y - 50);
    d.innerHTML = html;
    anim(d, [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-90px)", opacity: 0 }], 1200).then(function () { d.remove(); });
  }
  function ring(p, size, ms, delay, wd) {
    var d = fxEl("czm-ring", p.x, p.y);
    d.style.borderWidth = (wd || 7) + "px";
    return anim(d, [{ width: "20px", height: "20px", opacity: 0 }, { width: "40px", height: "40px", opacity: 1, offset: 0.06 },
                    { width: size + "px", height: size + "px", opacity: 0 }], ms, { delay: (delay || 0) / SPEED }).then(function () { d.remove(); });
  }
  function glow(p, size, ms) {
    var d = fxEl("czm-glow", p.x, p.y);
    d.style.width = d.style.height = size + "px";
    return anim(d, [{ scale: 0.15, opacity: 1 }, { scale: 1, opacity: 0 }], ms).then(function () { d.remove(); });
  }
  function impact(p) { return Promise.all([ring(p, 320, 700, 0, 11), ring(p, 230, 700, 140, 6), glow(p, 280, 700)]); }
  function fx(kind, from, to, s) {
    function done(p) {
      return p.then(function () {
        var left = fxl.querySelectorAll(".czm-x:not(.czm-float), svg.czm-bolt");
        for (var i = 0; i < left.length; i++) left[i].remove();
      });
    }
    var all, i;
    if (kind === "bridge") {
      var es = (s ? s.edges : []).map(function (i2) { return W.edges[i2]; }).filter(function (e) { return e.k !== "warp"; });
      if (!es.length) return fx("beam", from, to, s);
      all = [];
      es.forEach(function (e) {
        var a = node(e.a), b = node(e.b), n = Math.max(3, Math.round(dist(a, b) / 28)), ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
        for (var k = 1; k < n; k++) {
          var d = fxEl("czm-plank", a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n);
          d.style.rotate = ang + "rad";
          all.push(anim(d, [{ opacity: 0, scale: 3 }, { opacity: 1, scale: 1 }], 240, { delay: all.length * 110 / SPEED }));
        }
      });
      return done(Promise.all(all).then(function () { return hold(500); }));
    }
    if (kind === "wave") {
      var r = Math.max(260, Math.min(900, dist(from, to) + 90));
      return done(Promise.all([glow(from, 300, 800), ring(from, 2 * r, 1300, 0, 13), ring(from, 2 * r, 1300, 220, 9), ring(from, 2 * r, 1300, 440, 5),
                               hold(950).then(function () { return impact(to); })]));
    }
    if (kind === "beam") {
      var ms = Math.min(1700, 700 + dist(from, to) * 1.1), kf = [{ left: from.x + "px", top: from.y + "px" }, { left: to.x + "px", top: to.y + "px" }];
      all = [glow(from, 240, 600)];
      for (i = 0; i < 7; i++) {
        var orb = fxEl("czm-orb", from.x, from.y);
        orb.style.scale = String(1 - i * 0.12); orb.style.opacity = String(1 - i * 0.13);
        all.push(anim(orb, kf, ms, { easing: "ease-in-out", delay: i * 50 / SPEED }));
      }
      return done(Promise.all(all).then(function () { return impact(to); }));
    }
    if (kind === "bolt") {
      var strike = function () {
        var x0 = to.x + 90 + Math.random() * 80, y0 = to.y - 820, pts = [];
        for (var k = 0; k <= 9; k++) pts.push(Math.round(x0 + (to.x - x0) * k / 9 + (k && k < 9 ? (Math.random() - 0.5) * 110 : 0)) + "," + Math.round(y0 + (to.y - y0) * k / 9));
        var v = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        v.setAttribute("class", "czm-bolt"); v.setAttribute("width", "720"); v.setAttribute("height", String(W.H));
        v.innerHTML = '<polyline class="czm-halo" points="' + pts.join(" ") + '"/><polyline points="' + pts.join(" ") + '"/>';
        fxl.appendChild(v);
        flash.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: 380 / SPEED });
        shake(380);
        return anim(v, [{ opacity: 1 }, { opacity: 0.1 }, { opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }, { opacity: 0 }], 400).then(function () { v.remove(); });
      };
      return done(strike().then(function () { return hold(130); }).then(strike).then(function () { return impact(to); }));
    }
    if (kind === "collapse") {
      shake(950);
      all = [anim(fxEl("czm-hole", to.x, to.y + 6), [{ scale: 0 }, { scale: 1.15, offset: 0.7 }, { scale: 1 }], 900), ring(to, 280, 800, 250, 8)];
      for (i = 0; i < 12; i++) {
        var an = i / 12 * Math.PI * 2, dust = fxEl("czm-dust", to.x, to.y), k2 = 0.7 + Math.random() * 0.6;
        all.push(anim(dust, [{ transform: "translate(0,0) scale(.5)", opacity: 0.95 },
                             { transform: "translate(" + Math.cos(an) * 140 * k2 + "px," + Math.sin(an) * 95 * k2 + "px) scale(2.2)", opacity: 0 }], 1200, { delay: (i % 3) * 110 / SPEED }));
      }
      return done(Promise.all(all));
    }
    if (kind === "portal") {
      return done(Promise.all([anim(fxEl("czm-swirl", to.x, to.y), [{ scale: 0, rotate: "0deg", opacity: 1 }, { scale: 1.2, rotate: "420deg", opacity: 1, offset: 0.45 },
                                                                   { scale: 1, rotate: "760deg", opacity: 1, offset: 0.8 }, { scale: 0.7, rotate: "900deg", opacity: 0 }], 1500),
                               hold(1000).then(function () { return ring(to, 280, 500, 0, 8); })]));
    }
    if (kind === "rise") {
      var ray = fxEl("czm-ray", to.x, to.y + 30);
      return done(Promise.all([anim(ray, [{ height: "0px", opacity: 1 }, { height: "430px", opacity: 1, offset: 0.55 }, { height: "520px", opacity: 0 }], 1400),
                               glow(to, 280, 900), hold(700).then(function () { return ring(to, 260, 600, 0, 8); })]));
    }
    return Promise.resolve();
  }

  /* ── 10. the camera: the scroll, and nothing but the scroll ───────────── */

  function padTop() { return world ? world.offsetTop : 0; }
  function inView(y) { var at = y + padTop(); return at > sc.scrollTop + 320 && at < sc.scrollTop + sc.clientHeight - 200; }
  function glideTo(top, ms) {
    return new Promise(function (res) {
      var a = sc.scrollTop, b = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, top)), d = ms / SPEED, t0 = 0, g = gen;
      if (Math.abs(a - b) < 4) { res(); return; }
      function step(t) {
        if (!t0) t0 = t;
        if (g !== gen) { res(); return; }
        if (skip) { skip = false; sc.scrollTop = b; res(); return; }
        var k = Math.min(1, (t - t0) / d), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        sc.scrollTop = a + (b - a) * e;
        if (k < 1) requestAnimationFrame(step); else res();
      }
      requestAnimationFrame(step);
    });
  }
  function centre(y) { return y + padTop() - Math.round(sc.clientHeight * 0.52); }
  function glide(y, ms) { return glideTo(centre(y), ms); }
  /* the first arrival: the whole climb, from the summit down to the first level */
  function flyover() {
    var g = gen;
    skip = false; flying = true; T.busy = true;
    sc.scrollTop = 0;
    return new Promise(function (res) { setTimeout(res, 900); })
      .then(function () { if (g === gen) return glideTo(sc.scrollHeight, Math.min(6500, 1800 + W.H * 0.62)); })
      .then(function () {
        flying = false;
        if (g !== gen) return;
        T.busy = false; S.flown = 1; keep();
      });
  }

  /* ── 11. telling ──────────────────────────────────────────────────────── */

  /* a refusal is turned back on the player; a secret is an event they made
     happen without knowing it */
  function nope(n, key, v) {
    W0.Notify.say(tx(key).replace("{n}", v), { kind: "warn", icon: "lock" });
    var d = nodes.querySelector('[data-i="' + n.id + '"]');
    if (d) { d.classList.remove("czm-nope"); void d.offsetWidth; d.classList.add("czm-nope"); }
    W0.Sound.ui("deny", 0.5);
  }
  function told(key, icon) { W0.Notify.say(tx(key), { kind: "rare", icon: icon || "sparkles" }); }

  /* a reward of the shell's, granted and flown from the tile into its chip */
  function pay(n, rw) {
    if (!MT || !MT.active()) return;
    var d = nodes.querySelector('[data-i="' + n.id + '"]');
    var from = d ? d.getBoundingClientRect() : null;
    var before = rw.kind === "coins" ? MT.coins() : rw.kind === "ticket" ? MT.tickets() : 0;
    MT.grant(rw);
    MT.fx({ rw: rw, from: from, before: before, tag: !MT.isPiece(rw) });
  }

  /* ── 12. playing it ───────────────────────────────────────────────────── */

  /* The secrets a change has set off, played one after the other: the camera
     goes, the board dims, the effect plays, the thing lands, and the camera
     comes home. Their state is the save's the moment they fire. */
  function check(o) {
    var hits = W.secrets.filter(function (s) {
      return !S.fired[s.id] && s.of.every(function (i) { return s.t === "star3" ? T.stars[i] === 3 : open(node(i)); });
    });
    if (!hits.length) return null;
    hits.forEach(function (s) { S.fired[s.id] = 1; });
    keep();
    return play(hits, o);
  }
  function focusOf(s) {
    if (s.nodes.length) return node(s.nodes[0]);
    if (s.opens.length) return node(s.opens[0]);
    var e = W.edges[s.edges[0]], a = node(e.a), b = node(e.b);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function play(hits, o) {
    var g = gen, home = sc.scrollTop, moved = false, chain = Promise.resolve();
    T.busy = true;
    hits.forEach(function (s) {
      chain = chain.then(function () {
        if (g !== gen) return null;
        var f = focusOf(s);
        told(s.say, s.opens.length ? "unlock" : "sparkles");
        W0.Sound.ui("reward", 0.7);
        var go = Promise.resolve();
        if (!inView(f.y) && CAMERA === "follow") go = hold(350).then(function () { moved = true; return glide(f.y, 750); });
        return go.then(function () {
          if (g !== gen) return null;
          veil.classList.add("czm-on");
          return hold(380).then(function () { return fx(FXMODE === "own" ? s.fx : FXMODE, o || f, f, s); });
        }).then(function () {
          if (g !== gen) return null;
          veil.classList.remove("czm-on");
          reveal(s); see(); draw(); keep();
          s.nodes.concat(s.opens).forEach(function (i) { ring(node(i), 200, 650, 450, 6); });
          return hold(1300);
        });
      });
    });
    return chain.then(function () { if (g === gen && moved) return glideTo(home, 750); })
                .then(function () { if (g === gen) T.busy = false; });
  }

  function after(n) {
    if (n.k !== "spot") S.me = n.id;
    see(); draw(); keep();
    check(n);
  }
  function hit(n) {
    var hp = (S.hp[n.id] != null ? S.hp[n.id] : n.hp) - 1;
    S.hp[n.id] = hp;
    W0.Sound.ui("tap", 0.6);
    if (hp > 0) {
      draw(); keep();
      var d = nodes.querySelector('[data-i="' + n.id + '"]');
      if (d) d.classList.add("czm-nope");
      return;
    }
    S.done[n.id] = 1;
    W0.Sound.ui("gain", 0.7);
    after(n);
  }
  /* through a portal: the blue way in, out by the orange one — for the far
     level, out by its own portal (Y), one dotted road from it */
  function warp(n) {
    var g = gen, t = node(n.to);
    S.done[n.id] = S.done[t.id] = 1;
    T.busy = true; draw(); keep();
    W0.Sound.ui("open", 0.7);
    fx("portal", n, n).then(function () {
      if (g !== gen) return null;
      S.me = t.id; draw();
      return glide(t.y, 950).then(function () { return fx("portal", t, t); });
    }).then(function () {
      if (g !== gen) return;
      T.busy = false; see(); draw(); keep(); check(n);
    });
  }
  function act(n) {
    if (n.k === "spot") { if (!nearOpen(n)) return nope(n, "far"); return hit(n); }
    if (n.trophy && reach(n)) {
      if (!open(n)) { S.done[n.id] = 1; float(n, img(CZ.shellArt("trophy") || "")); after(n); }
      if (LV.perfect()) levelCard(LV.bonus());
      return;
    }
    if (!reach(n)) return nope(n, "noway");
    if (!open(n) && !needOk(n)) return nope(n, n.need.node != null ? "lock" : n.need.stars ? "stars" : "key", n.need.stars);
    if (n.k === "dot") { S.me = n.id; draw(); keep(); return; }
    if (n.k === "level") { S.me = n.id; draw(); keep(); levelCard(n.n, n); return; }
    if (n.k === "portal") return warp(n);
    if (open(n)) return;
    if (n.k === "rock") return hit(n);
    if (n.need && n.need.keys) S.keys -= n.need.keys;
    S.done[n.id] = 1;
    if (n.k === "key") { S.keys++; float(n, img(piece("key")) + "+1"); W0.Sound.ui("gain", 0.7); }
    if (n.k === "gate") W0.Sound.ui("open", 0.7);
    after(n);
    /* what a chest holds is the shell's own gift, at this game's rates */
    if (MT && MT.active()) {
      if (n.k === "chest") pay(n, MT.randomReward(!!n.big));
      if (n.k === "bonus") pay(n, MT.reward("ticket", 1));
    }
  }

  /* THE PAWN WALKS THE ROADS to where it was sent, and what was tapped
     answers only once it has landed there: the map is a world the player
     travels, so the arrival is SEEN. The camera never leaves the place
     tapped — it is on screen, it is what the player is looking at — and the
     pawn comes to it: the part of the road off screen is skipped, the pawn
     enters at the edge the road comes in by and walks the rest, fast (a
     constant speed, no visible trip over TRIP ms), then a hop, a breath and
     the card. */
  var WALK = 900, LAND = 360;            // design px a second; the breath after landing, ms
  var TRIP = 1100;                       // the longest a visible walk may last, ms
  var EDGE = 90;                         // how far past the screen's edge the pawn starts, design px
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  /* a place's height on the screen, and whether the pawn standing there is seen */
  function onScreen(p) {
    var at = p.y + padTop() - sc.scrollTop;
    return at > -20 && at < sc.clientHeight + 40;
  }
  function put(p) { var z = p.zk || 1; pawn.style.left = p.x - 30 * z + "px"; pawn.style.top = p.y - 40 * z + "px"; }
  function landed(g) {
    if (g !== gen) return null;
    pawn.style.transition = "";
    keep();
    pawn.classList.remove("czm-land"); void pawn.offsetWidth; pawn.classList.add("czm-land");
    W0.Sound.ui("tick", 0.5);
    return wait(LAND / SPEED).then(function () { pawn.classList.remove("czm-land"); if (g === gen) T.busy = false; });
  }
  /* the way from one place to another along the roads, as a map of who
     came from where; `strict` only walks THROUGH places already open. A pair
     of portals the player has already been through is a road too: the pawn
     goes in by one and comes out of the other. */
  function warpOk(e) { return e.k === "warp" && open(node(e.a)) && open(node(e.b)); }
  function route(from, to, strict) {
    var prev = {}, q = [from];
    prev[from] = -1;
    while (q.length) {
      var i = q.shift();
      if (i === to) break;
      if (strict && i !== from && !open(node(i))) continue;
      W.adj[i].forEach(function (l) {
        if (prev[l.o] == null && passE(l.e) && (l.e.k !== "warp" || warpOk(l.e))) { prev[l.o] = i; q.push(l.o); }
      });
    }
    return prev;
  }
  function isWarp(a, b) { return W.adj[a].some(function (l) { return l.o === b && l.e.k === "warp"; }); }
  /* the pawn sinks into a portal, or rises out of one */
  function swirl(cls, ms) {
    pawn.classList.remove("czm-sink", "czm-rise"); void pawn.offsetWidth; pawn.classList.add(cls);
    return wait(ms / SPEED);
  }
  /* where a road from `a` (off screen) to `b` crosses into view, EDGE past
     the edge it comes in by */
  function entry(a, b) {
    var top = sc.scrollTop - padTop(), y = a.y > b.y ? top + sc.clientHeight + EDGE : top - EDGE;
    var t = Math.abs(b.y - a.y) < 1 ? 0 : Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y)));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  function walk(n) {
    var g = gen, from = S.me != null ? S.me : start().id;
    if (!pawn || from === n.id) return Promise.resolve();
    /* through open places first; failing that, along any road the map shows */
    var prev = route(from, n.id, true);
    if (prev[n.id] == null) prev = route(from, n.id, false);
    T.busy = true;
    /* NO ROAD THERE (a level reached through a portal): the pawn lands on it */
    if (prev[n.id] == null) {
      S.me = n.id;
      pawn.style.transition = "none";
      put(n);
      void pawn.offsetWidth;
      return landed(g);
    }
    var way = [from];
    for (var at = n.id; at !== from; at = prev[at]) way.splice(1, 0, at);
    /* the road cut at every portal it goes through: a LEG is walked, the
       step from one leg to the next is a jump through a pair of portals */
    var legs = [[way[0]]], k;
    for (k = 1; k < way.length; k++) {
      if (isWarp(way[k - 1], way[k])) legs.push([way[k]]);
      else legs[legs.length - 1].push(way[k]);
    }
    var chain = Promise.resolve();
    legs.forEach(function (leg, li) {
      chain = chain.then(function () { return g === gen ? runLeg(g, leg, li, li === legs.length - 1) : null; });
    });
    return chain.then(function () { pawn.classList.remove("czm-sink", "czm-rise"); return landed(g); });
  }
  /* One leg of a trip. Out of a portal first, when it starts at one: the pawn
     sinks into the way in if that one is on screen, and rises out of this
     one if it is. Then the leg as a walk: what of it is off screen is
     skipped, the pawn entering at the edge the road comes in by; a leg that
     is never on screen at all is crossed in no time. */
  function runLeg(g, leg, li, last) {
    var go = Promise.resolve(), k;
    if (li > 0) {
      var exit = node(leg[0]), into = node(exit.to);
      if (onScreen(into)) go = go.then(function () { W0.Sound.ui("open", 0.6); return swirl("czm-sink", 260); });
      go = go.then(function () {
        if (g !== gen) return null;
        pawn.style.transition = "none";
        put(exit); S.me = exit.id;
        void pawn.offsetWidth;
        if (!onScreen(exit)) { pawn.classList.remove("czm-sink"); return null; }
        if (!onScreen(into)) W0.Sound.ui("open", 0.6);
        return swirl("czm-rise", 300);
      });
    }
    return go.then(function () {
      if (g !== gen) return null;
      /* the last place of the leg off screen: everything up to it is skipped
         (the target of the trip, on screen, is never one of them) */
      var off = -1;
      for (k = 0; k < leg.length - (last ? 1 : 0); k++) if (!onScreen(node(leg[k]))) off = k;
      if (off === leg.length - 1) {                 // never on screen: crossed at once
        pawn.style.transition = "none";
        put(node(leg[off])); S.me = leg[off];
        return null;
      }
      var cur = node(leg[0]);
      if (off >= 0) {
        cur = entry(node(leg[off]), node(leg[off + 1]));
        S.me = leg[off];
        pawn.style.transition = "none";
        put(cur);
        void pawn.offsetWidth;
      }
      var rest = leg.slice(off + 1 > 0 ? off + 1 : 1), len = 0, p = cur;
      if (!rest.length) return null;
      for (k = 0; k < rest.length; k++) { len += dist(p, node(rest[k])); p = node(rest[k]); }
      var speed = Math.max(WALK, len / (TRIP / 1000)), minStep = Math.min(120, TRIP / rest.length / 2);
      var chain = Promise.resolve();
      rest.forEach(function (id) {
        chain = chain.then(function () {
          if (g !== gen) return null;
          var b = node(id), ms = Math.round(Math.max(minStep, dist(cur, b) / speed * 1000) / SPEED);
          pawn.style.transition = "left " + ms + "ms linear, top " + ms + "ms linear";
          put(b);
          cur = b; S.me = id;
          return wait(ms);
        });
      });
      return chain;
    });
  }

  function onTap(e) {
    var t = e.target.closest ? e.target.closest(".czm-nd[data-i]") : null;
    if (!t || T.busy) return;
    var n = node(+t.getAttribute("data-i"));
    if (n.k !== "spot" && !n.trophy && reach(n)) walk(n).then(function () { act(n); });
    else act(n);
  }

  /* ── 13. a level's card ───────────────────────────────────────────────── */

  /* The shell's own card, as on the cards layout: what the level asks for,
     what it was cleared with, the way in. Its round is the trip: the player
     comes back to the map, and the map answers then (`show`). */
  function levelCard(n, nd) {
    var f = LV.info(n);
    if (!f) return;
    var keepIt = nd && nd.fort;
    MODAL.open({
      eyebrow: f.bonus ? LV.total() + "/" + LV.max() : CZ.t("world") + " " + (f.band + 1) + " · " + f.bandName,
      title: f.bonus ? LV.text("endless") : (keepIt ? tx("keepName") : LV.text("level")) + " " + n,
      fill: function (body, close) {
        var card = el("div", "cz-lv");
        if (!f.bonus) card.insertAdjacentHTML("beforeend", CZ.stars3(f.stars));
        card.appendChild(el("p", "", f.goal));
        if (!f.bonus && f.diff != null) card.insertAdjacentHTML("beforeend", CZ.flames(f.diff));
        if (f.played && f.best) card.appendChild(el("div", "best", up(LV.text("best")) + " <b>" + CZ.num(f.best) + "</b>"));
        var go = CZ.button({ kind: "pill", cls: "is-play", role: "play", pic: MENU.bicon("play"),
                             label: f.played ? LV.text("replay") : MENU.text("play"), inside: true });
        go.node.addEventListener("click", function () { close(); LV.play(n); });
        card.appendChild(go.node);
        body.appendChild(card);
      }
    });
  }

  /* ── 14. the arrival ──────────────────────────────────────────────────── */

  /* What the player earned since the board last showed a level is played
     now, level by level: the stars pop, the fog steps back, a secret goes
     off, or three plain stars pay a gold pulse. The first arrival of all is
     the fly-over. */
  function show() {
    load();
    place();
    gen++;
    var g = gen, real = realStars(), gains = [];
    T.busy = false; flying = false; skip = false;
    fogEls = {}; fogs.forEach(function (f) { f.textContent = ""; });
    T.stars = {};
    W.nodes.forEach(function (n) {
      if (n.k !== "level") return;
      var was = S.st[n.id] || 0;
      if (real[n.id] > was) { gains.push({ n: n, st: real[n.id], was: was }); T.stars[n.id] = was; }
      else T.stars[n.id] = real[n.id];
    });
    gains.sort(function (a, b) { return a.n.n - b.n.n; });
    /* the pawn stands where the player last was: the level just played */
    var lp = byN[LV.landing()];
    if (lp && knownN(lp)) S.me = lp.id;
    see(); draw();
    var at = gains.length ? gains[0].n : (S.me != null ? node(S.me) : start());
    sc.scrollTop = Math.max(0, centre(at.y));
    parallax();
    requestAnimationFrame(function () { depth(); gleam(); });       // a board measured before it was laid out
    CZ.enter(box);
    var first = INTRO && !S.flown ? flyover() : Promise.resolve();
    first.then(function () {
      if (g !== gen) return null;
      if (gains.length && !inView(gains[0].n.y)) return glide(gains[0].n.y, 600);
    }).then(function () { return gainsFrom(0); });

    function gainsFrom(i) {
      if (g !== gen || i >= gains.length) { if (g === gen) T.busy = false; return null; }
      var gn = gains[i], n = gn.n;
      T.busy = true;
      T.stars[n.id] = gn.st; S.st[n.id] = gn.st; S.me = n.id; T.pop = n.id;
      see(); draw(); keep();
      W0.Sound.ui("star", 0.6);
      return hold(650).then(function () {
        if (g !== gen) return null;
        var p = check(n);
        if (!p && gn.st === 3 && gn.was < 3 && PLAIN === "pulse") {
          ring(n, 280, 700);
          if (MT && MT.active()) pay(n, MT.reward("coins", Math.max(1, Math.round(MT.ticketPrice() / 10))));
        }
        return p;
      }).then(function () { return gainsFrom(i + 1); });
    }
  }

  /* THE SKIN, published at load (levels.js resolves it on the map's first
     open), and the one rule levels.js reads before it: which levels open. */
  window.__FRONT__.map = {
    build: buildView,
    node: function () { return box; },
    show: show,
    open: levelOpen
  };
})();
