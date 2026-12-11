/* radiam's video pilot — injected by tools/shoot.mjs inside the Game module, so
   it reads the dial itself (the three rings, their beads and steps, the
   eclipse's dead rays) and turns a plate through the game's own onDown /
   onMove / onUp: the same drag a finger makes.

   Every time the dial is at rest and full, it tries every ring (that is not
   frozen) at every detent offset, reads which rays WOULD pay with the game's own
   rule (a nova is wild, a ray under the ink is blocked, three matching beads
   pay), and plays the best move: a double or a triple ray beats a single, a ray
   carrying a power bead is worth more, one carrying ice is worth less. When no
   move pays it turns the ring that sets up the most near misses. The drag takes
   a third of a second or so, then a short beat before the next move, so the dial
   is always doing something a viewer can follow. */
window.__PILOT = (function () {
  var plan = null, frame = 0, cool = 20, moves = 0, paid = 0, steps = 0, err = null, why = null;

  /* Under the shooter's virtual time several frames can share one clock
     reading, so the motor hands update() a dt of exactly 0 on some of them, and
     the game's own rest test (tickRest: `moved < 0.6 * dt`) then fails on every
     such frame and the dial never counts as still. A frame that lasts no time
     says nothing about rest: skip it, keep the game's rule for the others. */
  var tickRest0 = tickRest;
  tickRest = function (r, dt) { if (dt > 0) tickRest0(r, dt); };

  function beadAt(j, s, k, d) {
    var r = rings[j];
    return r.slots[mod(s - (r.step + (j === k ? d : 0)), N)];
  }

  /* what ray s would be if ring k were turned d detents: { colour, value } or null */
  function ray(s, k, d) {
    var c = -1, v, j, val = 10, big = false;
    if (Eclipse.dead(s)) return null;
    for (j = 0; j < 3; j++) {
      v = beadAt(j, s, k, d);
      if (v === null || v === undefined) return null;
      if (v & ICE) val -= 8;
      if (v & BOON) val += 6;
      if (v & (BOMB | NOVA | SCORE)) big = true;
      if (v & NOVA) continue;
      if (c < 0) c = hueOf(v); else if (c !== hueOf(v)) return null;
    }
    return { colour: c, value: val, big: big };
  }

  /* how many rays have two beads of one colour and a third that is not, or is wild */
  function nearMisses(k, d) {
    var n = 0, s, j, v, cnt;
    for (s = 0; s < N; s++) {
      if (Eclipse.dead(s)) continue;
      cnt = {};
      for (j = 0; j < 3; j++) {
        v = beadAt(j, s, k, d);
        if (v === null || v === undefined) continue;
        cnt[v & NOVA ? "w" : hueOf(v)] = (cnt[v & NOVA ? "w" : hueOf(v)] || 0) + 1;
      }
      for (v in cnt) if (v !== "w" && cnt[v] + (cnt.w || 0) >= 2) n++;
    }
    return n;
  }

  /* The third star (2.2 x the level's objective, the manifest's 2100..13900 lerp)
     ends the round on its end screen: a take must stay a round in progress. Past
     1.4 x the objective (or while a score window is open) the pilot keeps turning the
     dial but stops looking for rays to pay, and from 0.3 x on it leaves the rays
     that carry a bomb, a nova or a score bead alone: one of those is worth most
     of a level's third star in a single move. */
  function goalEst() {
    var n = CONFIG.level || 1;
    return Math.round((2100 + 11800 * (n - 1) / 29) / 100) * 100;
  }

  function choose() {
    var g = goalEst(), capped = score >= 1.4 * g || (mulK > 1 && score >= 0.3 * g), wary = score >= 0.3 * g;
    var best = null, bestV = -1e9, k, d, s, r, n, total, v, near;
    for (k = 0; k < 3; k++) {
      if (rings[k].cold > 0) continue;
      for (d = -6; d <= 6; d++) {
        if (!d) continue;
        n = 0; total = 0;
        for (s = 0; s < N; s++) {
          r = ray(s, k, d);
          if (r) { n++; total += r.value - (wary && r.big ? 400 : 0); }
        }
        if (n && capped) v = -1000 - n;
        else if (n && total < 0) v = total;
        else if (n) v = 100 + total * (1 + 0.6 * (n - 1));
        else { near = nearMisses(k, d); v = near;}
        v += Math.random() - 0.3 * Math.abs(d);
        if (v > bestV) { bestV = v; best = { k: k, d: d, pays: n }; }
      }
    }
    return best;
  }

  function full() {
    var i, k;
    for (i = 0; i < 3; i++) for (k = 0; k < N; k++) if (rings[i].slots[k] === null || rings[i].slots[k] === undefined) return false;
    return true;
  }

  function quiet() {
    return !grab && settled() && flyers.length === 0 && full() &&
      fuses.length === 0 && sweeps.length === 0 && novas.length === 0 && booms.length === 0 && beams.length === 0;
  }

  function point(a, rad) { return { x: cx + Math.sin(a) * rad, y: cy - Math.cos(a) * rad }; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  return {
    step: function () { steps++; try { run(); } catch (e) { err = String(e && e.stack || e).slice(0, 300); } },
    /* a little below the dial's middle: the square's crop sits higher than its focus, and the dial is 660 px tall */
    focus: function () { return { x: Math.round(cx), y: Math.round(cy + 60) }; },
    report: function () {
      return { ok: !finale && (!window.__WEB__ || window.__WEB__.state() === "playing"), score: score, moves: moves, paid: paid, combo: bestCombo, finale: !!finale, steps: steps, err: err, why: why };
    }
  };
  function run() {
    {
      if (finale || !rings || !rings[0].slots) return;
      var m, t, a;
      if (plan) {
        frame++;
        t = Math.min(1, frame / plan.frames);
        a = plan.a0 + plan.d * SLOT * ease(t);
        if (frame === 1) onDown(point(plan.a0, plan.rad));
        else onMove(point(a, plan.rad));
        if (t >= 1) { onUp(); plan = null; cool = 8 + Math.floor(Math.random() * 12); }
        return;
      }
      if (cool > 0) { cool--; return; }
      if (!quiet()) { why = [!!grab, settled(), flyers.length, full(), fuses.length, sweeps.length, novas.length, booms.length, beams.length].join(); return; }
      m = choose();
      if (!m) return;
      moves++; if (m.pays) paid++;
      plan = { ring: m.k, d: m.d, rad: rings[m.k].rad, a0: Math.floor(Math.random() * N) * SLOT,
               frames: Math.min(30, 9 + 4 * Math.abs(m.d)) };
      frame = 0;
    }
  }
})();
