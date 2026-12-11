/* vipera's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the head, its heading, the burrow's items, the tuning) and plays it
   through the game's own onDown(): the same swerve a tap makes.

   It is a look-ahead player. Every step it plays the next 1.4 s forward a few
   ways — keep the heading, swerve now, swerve later, swerve twice — on the
   game's own steering rule, and scores each future: a gem eaten is worth its
   points, a bonus more, a hazard touched is a heavy loss (sooner is worse), a
   wall is a small one, and the eagle's half of the frame is to be left. It
   swerves when the best future starts with a swerve. The hazards are read
   with the game's own timers (a trap up, a geyser bursting), at the time the
   head would get there. */
window.__PILOT = (function () {
  var DT = 1 / 30, N = 42, MARGIN = 16;
  var VALUE = { orb: 10, mega: 40, fly: 80, idol: 80, amber: 80, rainbow: 80 };
  var PLANS = [[], [0], [0, 8], [0, 14], [0, 20], [8], [14], [20], [8, 20]];

  function danger(it, hx, cp, t, hr) {
    var dx = hx - it.x, dy = cp - it.p, r, ex;
    if (it.type === "log") {
      dx = hx - (it.x + it.vx * t);
      ex = dx - clamp(dx, -T.logLen * 0.5, T.logLen * 0.5);
      r = hr + T.logR + MARGIN;
      return ex * ex + dy * dy <= r * r;
    }
    if (it.type === "bolt") {
      if (it.st < 0 || it.hit) return false;
      if (Math.abs((it.w - it.st) - t) > 0.3) return false;
      r = hr + T.boltR + MARGIN;
      return dx * dx + dy * dy <= r * r;
    }
    if (it.type === "trap" && !trapUp(it)) return false;
    if (it.type === "geyser" && !geyserBursting(it)) return false;
    r = hr + MARGIN + (it.type === "geyser" ? T.geyserR * 1.05 : (ITEM_HIT[it.type] || 30));
    return dx * dx + dy * dy <= r * r;
  }

  function simulate(plan) {
    var lo = Layout.left + T.edge, hi = Layout.right - T.edge, hr = headRadius() * 0.72;
    var hx = headX, a = ang, d = dir, cp = camP, sp = speed, val = 0, got = {}, s, i, it, t, k, rt0 = runT, dx, dy, r;
    var near = [];
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (it.p > camP - 80 && it.p < camP + sp * DT * N + 120) near.push(i);
    }
    try {
      for (s = 0; s < N; s++) {
        if (plan.indexOf(s) >= 0) d = -d;
        a = clamp(a + d * T.turn * DT, -T.maxAngle, T.maxAngle);
        hx += Math.sin(a) * sp * DT; cp += Math.cos(a) * sp * DT;
        if (hx < lo) { hx = lo; d = 1; a = 0; val -= 4; }
        else if (hx > hi) { hx = hi; d = -1; a = 0; val -= 4; }
        t = (s + 1) * DT;
        runT = rt0 + t;
        for (k = 0; k < near.length; k++) {
          i = near[k]; it = items[i];
          if (PICKUP[it.type]) {
            if (got[i]) continue;
            dx = hx - it.x; dy = cp - it.p; r = hr + ITEM_HIT[it.type];
            if (dx * dx + dy * dy <= r * r) { got[i] = 1; val += VALUE[it.type] * (1 - 0.35 * t / (N * DT)); }
          } else if (danger(it, hx, cp, t, hr)) {
            return val - 1000 * (1.6 - t / (N * DT));
          }
        }
        // the eagle: leave the half it is hunting before it stoops
        if (eagle && eagle.ph !== "dive" && (eagle.side < 0 ? hx < Layout.cx + 30 : hx > Layout.cx - 30)) val -= 12;
        if (eagle && eagle.ph === "dive" && (eagle.side < 0 ? hx < Layout.cx + 40 : hx > Layout.cx - 40)) val -= 200;
      }
    } finally { runT = rt0; }
    // a head kept near the middle has both ways out
    return val - Math.abs(hx - Layout.cx) * 0.03;
  }

  return {
    step: function () {
      if (dieT >= 0 || !items) return;
      var best = -1e9, bestNow = -1e9, i, v, lock = Math.ceil(T.tapLock / DT);
      for (i = 0; i < PLANS.length; i++) {
        if (PLANS[i].length > 1 && PLANS[i][1] - PLANS[i][0] < lock) continue;
        v = simulate(PLANS[i]);
        if (PLANS[i][0] === 0) bestNow = Math.max(bestNow, v);
        else best = Math.max(best, v);
      }
      if (bestNow > best + 1 && tapT <= 0) onDown();
    },
    focus: function () { return { x: Math.round(headX), y: Math.round(anchorY) }; },
    report: function () {
      return { ok: bites === 0 && dieT < 0, bites: bites, score: score, length: len, dead: dieT >= 0 };
    }
  };
})();
