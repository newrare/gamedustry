/* orbinity's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the comet, the planets, the clock) and plays it through the game's
   own onDown(): the same tap a finger makes.

   It plays the game's landing hint. While the comet circles a planet, every
   step it flies the comet forward from where it is NOW, on the game's own
   flyStep — the heading it would leave on, gravity, the planets and moons on
   the move, the pulsars' shields, the streams' lanes — exactly as
   drawLandingHint does, and reads where that shot ends: a planet is a hop
   (worth most when it is the nova), a hole's ring is a free relay, a wall or
   a moon or a rock is a broken chain. It taps when the shot lands, waits for
   the nova while the chain clock allows, and rides a few turns rather than
   throw a shot that would end the chain. */
window.__PILOT = (function () {
  var STEP = 1 / 60, HORIZON = 3.0, DWELL = 0.18;
  var web = null, wasFlying = true, dwell = 0, prevCombo = 0, broken = 0, taps = 0;
  var ps = { x: 0, y: 0, dx: 0, dy: 0, skip: null, ft0: 0 }, pd = { dx: 0, dy: 0 };
  var plat = [], psides = [];

  /* Fly the comet from where it is, released now: what the shot comes to.
       10 the nova, 4 a black hole's relay, 3 a planet, 0 nothing yet,
       -1 a broken chain. */
  function simulate() {
    var sp = flightSpeed(), host = comet.host, i, t, res, out = 0;
    launchDir(pd);
    ps.x = comet.x; ps.y = comet.y; ps.dx = pd.dx; ps.dy = pd.dy; ps.skip = null; ps.ft0 = 0;
    fillLatch(plat);
    psides.length = 0;
    try {
      for (i = 0; i < HORIZON / STEP; i++) {
        t = (i + 1) * STEP;
        moveBodies(clock + t);
        if (plat.length && t > S.latchHold) plat.length = 0;
        res = flyStep(ps, STEP, sp, plat, host, psides, clock + t, t);
        if (!res) continue;
        if (typeof res === "string") {
          if (res === "wall") { if ((BIO && BIO.soft) || t < S.safe) continue; out = -1; break; }
          if (res === "moon" || res === "rock") { if (t < S.safe) continue; out = -1; break; }
          if (res === "hole") { out = 4; break; }
          continue;            // a shield, a repulsor, a wormhole: the flight goes on
        }
        out = res.nova ? 10 : 3;
        break;
      }
    } finally { moveBodies(clock); }
    return out;
  }

  return {
    step: function (w) {
      if (w) web = w;
      if (!comet || !planets) return;
      if (combo < prevCombo) broken++;
      prevCombo = combo;
      if (run || comet.flying) { wasFlying = true; return; }
      if (wasFlying) { wasFlying = false; dwell = 0; }
      dwell += STEP;
      if (comet.host.auto || endIn >= 0 || dwell < DWELL) return;
      var v = simulate();
      var urgent = orbitTurns > 1.1 || (comboT > 0 && comboT < 0.9);
      if (v >= 10 || (v >= 3 && (!novaP || urgent)) || (v >= 0 && orbitTurns > 1.7)) {
        taps++;
        onDown();
      }
    },
    focus: function () { return comet ? { x: Math.round(comet.x), y: Math.round(comet.y) } : null; },
    report: function () {
      return {
        ok: broken === 0 && endIn < 0 && !overtime && (!web || web.state() === "playing"),
        broken: broken, taps: taps, score: score, combo: combo, bestCombo: bestCombo, hops: hops
      };
    }
  };
})();
