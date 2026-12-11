/* gelatile's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the board (the
   tiles, the targets waiting, the walls) and plays the round through the
   game's own onDown / onMove / onUp: the same slow drag a thumb makes, which
   leans the tiles and commits the swipe.

   It plays a show and not a strong game. Every 0.6 to 0.8 s of the round's
   clock it tries the four swipes with the game's own `plan(dir)`, scores the
   board each one leaves — merges (a twin pair stamped, a frozen tile thawed),
   free cells, the biggest tiles kept along a snake from the bottom-left
   corner, a best next swipe one ply further — and plays the best. A tile that
   would land on a target is a loss weighted by its value (a small jelly is a
   cheap sacrifice, a big one never), and a ghost walked out of the board too.
   It never makes the goal tile: a level that is won ends the take on its end
   screen, so a merge that would reach the goal is refused unless it is the
   only move left. */
window.__PILOT = (function () {
  var N = 4, GAP_MIN = 0.6, GAP_VAR = 0.2, DRAG_FRAMES = 5;
  var DIRS = ["left", "right", "up", "down"];
  var order = [], W = [];     // the snake from the bottom-left corner, as a weight per cell
  var nextAt = 0.9, drag = null, moves = 0, lastLevel = -1;

  (function () {
    var i, x, y, seq = [];
    for (y = N - 1; y >= 0; y--) {
      var row = [];
      for (x = 0; x < N; x++) row.push([x, y]);
      if ((N - 1 - y) % 2) row.reverse();
      seq = seq.concat(row);
    }
    for (i = 0; i < seq.length; i++) W[seq[i][1] * N + seq[i][0]] = (N * N - 1 - i) / 3;
    order = seq;
  })();

  function lg(v) { return Math.log(v) / Math.LN2; }

  /* the board a plan leaves: { v: values by cell, gain, merges, thaw, lost } */
  function after(dir, p) {
    var v = [], id = [], i, o, c, gain = 0, merges = 0, thaw = 0, lost = 0, at = {}, m, k;
    for (i = 0; i < N * N; i++) { v.push(0); id.push(0); }
    for (i = 0; i < p.ops.length; i++) {
      o = p.ops[i];
      if (o.exit) { lost += 2 * lg(Math.max(2, o.tile.v)) * lg(Math.max(2, o.tile.v)); continue; }
      if (o.merge) continue;
      c = cellAt(dir, o.k, o.to);
      v[c[1] * N + c[0]] = o.tile.v; id[c[1] * N + c[0]] = o.tile.id;
      at[o.tile.id] = c[1] * N + c[0];
    }
    for (i = 0; i < p.ops.length; i++) {
      o = p.ops[i];
      if (!o.merge) continue;
      m = o.merge; k = at[m.id];
      if (k === undefined) continue;
      v[k] *= 2; gain += v[k]; merges++;
      if (m.power && m.power.type === "freeze") thaw++;
    }
    return { v: v, gain: gain, merges: merges, thaw: thaw, lost: lost };
  }

  /* a swipe on plain values, for the ply after the first (no power, no spawn) */
  function slide(v, dir) {
    var out = v.slice(), k, i, line, res, last, c, moved = false;
    for (k = 0; k < N; k++) {
      line = [];
      for (i = 0; i < N; i++) { c = cellAt(dir, k, i); if (v[c[1] * N + c[0]]) line.push(v[c[1] * N + c[0]]); }
      res = []; last = -1;
      for (i = 0; i < line.length; i++) {
        if (last >= 0 && res[last] === line[i]) { res[last] *= 2; last = -1; } else { res.push(line[i]); last = res.length - 1; }
      }
      for (i = 0; i < N; i++) {
        c = cellAt(dir, k, i);
        var nv = res[i] || 0;
        if (out[c[1] * N + c[0]] !== nv) moved = true;
        out[c[1] * N + c[0]] = nv;
      }
    }
    return moved ? out : null;
  }

  function shape(v) {
    var s = 0, e = 0, i, x, y, a, b;
    for (i = 0; i < N * N; i++) {
      if (!v[i]) { e++; continue; }
      s += lg(v[i]) * W[i];
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      a = v[y * N + x];
      if (!a) continue;
      if (x < N - 1 && v[y * N + x + 1] === a) s += 4;
      if (y < N - 1 && v[(y + 1) * N + x] === a) s += 4;
    }
    return s + e * 9;
  }

  /* what the waiting targets do to the tiles that land on them */
  function strike(v) {
    var pen = 0, i, j, cp, c, t, kill, half;
    for (i = 0; i < cellPowers.length; i++) {
      cp = cellPowers[i];
      kill = cp.type === "fire" || cp.type === "comet" || cp.type === "boltV" || cp.type === "boltH";
      half = cp.type === "purple" || cp.type === "black";
      if (!kill && !half) continue;
      for (j = 0; j < cp.cells.length; j++) {
        c = cp.cells[j];
        t = v[c[1] * N + c[0]];
        if (!t) continue;
        pen += (t <= 4 ? 1 : lg(t) * lg(t) * (kill ? 2 : 1));
      }
    }
    return pen;
  }

  function choose() {
    var best = null, bestS = -1e9, i, d, p, r, s, v2, j, e, goal = L && L.goal ? L.goal : 0, hitsGoal, top;
    for (i = 0; i < DIRS.length; i++) {
      d = DIRS[i];
      p = plan(d);
      if (!p.valid) continue;
      r = after(d, p);
      top = 0; for (j = 0; j < r.v.length; j++) if (r.v[j] > top) top = r.v[j];
      hitsGoal = goal && top >= goal && maxTile < goal;
      s = shape(r.v) + r.merges * 14 + lg(Math.max(2, r.gain)) * 2 + r.thaw * 16 - r.lost - strike(r.v) * 1.4;
      // one ply further, on values alone
      e = -1e9;
      for (j = 0; j < DIRS.length; j++) { v2 = slide(r.v, DIRS[j]); if (v2) e = Math.max(e, shape(v2)); }
      s += (e > -1e8 ? e : -60) * 0.35;
      if (hitsGoal) s -= 1e5;
      s += Math.random() * 3;
      if (s > bestS) { bestS = s; best = d; }
    }
    return best;
  }

  function centre() { return { x: BX + S / 2, y: BY + S / 2 }; }
  function target(dir, k) {
    var c = centre(), dd = DV[dir], len = CELL * 0.9 * k;
    return { x: c.x + dd[0] * len, y: c.y + dd[1] * len };
  }

  return {
    step: function () {
      if (!L || won || over || ended || reached) return;
      if (CONFIG.level !== lastLevel) { lastLevel = CONFIG.level; nextAt = clock + 0.9; drag = null; moves = 0; }
      var c = centre(), t;
      if (drag) {
        // the drag in flight: it leans the tiles, then commits past 0.75 cells
        drag.f++;
        t = target(drag.dir, drag.f / DRAG_FRAMES);
        onMove(t);
        if (drag.f >= DRAG_FRAMES) { onUp(t); drag = null; moves++; nextAt = clock + GAP_MIN + Math.random() * GAP_VAR; }
        return;
      }
      if (clock < nextAt) return;
      var dir = choose();
      if (!dir) { nextAt = clock + 0.3; return; }
      onDown(c);
      drag = { dir: dir, f: 0 };
    },
    focus: function () { var c = centre(); return { x: c.x, y: c.y }; },
    report: function () {
      return { ok: !won && !over && !reached && moves >= 8, score: score, moves: moves, maxTile: maxTile, won: won, over: over };
    }
  };
})();
