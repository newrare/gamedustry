/* arcider's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the craft's line, the items on the road, the field) and steers it the
   way a finger does: it sets the held side (`touchSide`, then `apply()`), the
   same -1 / 0 / +1 a press on the left or right of the screen makes.

   It is a look-ahead player. Every step it flies the next 1.6 s forward a few
   ways — one side held, then another after a moment — on the game's own
   steering, speed and hit rules, and scores each future: a booster is worth a
   lot (it is what climbs the board), a charge cell is worth more the lower the
   shield is, a ramp is a small plus, and a mine, a barrier, a rival's hull or
   the gravel are heavy losses weighted by how soon they come. It steers into
   the first move of the best future. While the shield is high it goes for the
   boosters on a fork's fast line (mines and all), and it takes the charge
   branch once the shield has dropped. A rival is read where it will be, at its
   own pace and on its present line. */
window.__PILOT = (function () {
  var DT = 1 / 30, N = 48, HORIZON = N * DT;
  var PLANS = [];
  (function () {
    var sides = [-1, 0, 1], sw = [5, 10, 16, 24, 34], i, j, k;
    for (i = 0; i < 3; i++) {
      PLANS.push({ a: sides[i], k: 0, b: sides[i] });
      for (j = 0; j < 3; j++) {
        if (j === i) continue;
        for (k = 0; k < sw.length; k++) PLANS.push({ a: sides[i], k: sw[k], b: sides[j] });
      }
    }
  })();

  // 0 with both skids on the tarmac, 1 fully out in the gravel: the game's own
  // offAmount(), asked about a craft that is not yet where it is
  function offAt(b, p) {
    var t = forkAmt(p), c = roadX(p), hb = branchHalf(p, t) - T.tyre, o, d;
    if (t <= 0) d = Math.abs(b - c) - hb;
    else {
      o = branchOff(t);
      d = Math.min(Math.abs(b - c + o), Math.abs(b - c - o)) - hb;
    }
    return d <= 0 ? 0 : Math.min(1, d / T.offSpan);
  }
  function centreAt(b, p) {
    var t = forkAmt(p), c = roadX(p);
    if (t <= 0) return c;
    return b < c ? c - branchOff(t) : c + branchOff(t);
  }

  /* what is near enough to matter, read once a step and shared by every plan */
  function scene() {
    var cp = craftP(), reach = Math.max(speed, T.speedMin) * HORIZON * 1.7 + 360;
    var things = [], foes = [], i, it, r, fo;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (it.type === "ramp" && it.used) continue;
      if (it.p > cp - 90 && it.p < cp + reach) things.push({ t: it.type, p: it.p, x: itemX(it), got: false });
    }
    for (i = 0; i < rivals.length; i++) {
      r = rivals[i];
      if (r.p > cp - 200 && r.p < cp + reach) {
        fo = T.foes[r.kind];
        foes.push({ p: r.p, x: rivalX(r), pace: r.pace, match: !!fo.match, cost: fo.cost, hunt: fo.hunt > 0, ahead: r.p > cp });
      }
    }
    return { things: things, foes: foes };
  }

  function simulate(pl, sc) {
    var bxS = bx, leanS = lean, kickS = kick, camS = camP, multS = mult, boostS = boostT, crashS = crashT;
    var airS = air, airTS = airT, runS = runT, val = 0, s, t, w, sd, off, tgt, spd, base, cp, k, th, f, dy, dx, hurt;
    var low = 1 + (100 - shield) / 60;                 // a damaged hull fears everything more
    var cellV = 6 + (100 - shield) * 0.5, boostV = shield < 45 ? 30 : 64;
    var i, n = sc.things.length, m = sc.foes.length, pa, reach;
    for (i = 0; i < n; i++) sc.things[i].got = false;
    for (s = 0; s < N; s++) {
      sd = s < pl.k ? pl.a : pl.b;
      leanS += ((airS ? sd * T.airSteer : sd) - leanS) * Math.min(1, DT * T.leanEase);
      cp = camS + T.camZ;
      off = airS ? 0 : offAt(bxS, cp);
      tgt = 1 + (boostS > 0 ? T.boostGain : 0) - off * T.offDrag;
      if (crashS > 0) tgt *= 0.42;
      multS += (tgt - multS) * Math.min(1, DT * T.gripEase);
      base = T.speedMin + (T.speedMax - T.speedMin) * Math.min(1, runS / T.ramp);
      spd = base * multS;
      bxS += leanS * T.steer * (0.72 + 0.28 * Math.min(1, spd / T.speedMax)) * DT + kickS * DT;
      kickS *= Math.max(0, 1 - T.kickDrag * DT);
      camS += spd * DT; runS += DT; boostS -= DT; crashS -= DT;
      cp = camS + T.camZ;
      if (airS) {
        airTS -= DT;
        if (airTS <= 0) { airS = false; if (offAt(bxS, cp) > 0) val -= 90; }
      }
      val -= off * 14 + (sd ? 0.02 : 0);
      t = (s + 1) * DT;
      w = 1 - 0.3 * t / HORIZON;
      hurt = 1.6 - t / HORIZON;                         // sooner is worse
      reach = spd * DT * 0.5;

      for (i = 0; i < n; i++) {
        th = sc.things[i];
        dy = th.p - cp; dx = th.x - bxS;
        if (dy > 140 || dy < -140) continue;
        if (th.t === "block") {
          if (!airS && Math.abs(dy) < 30 + 12 + reach && Math.abs(dx) < 38 + 20) return val - 420 * hurt * low;
        } else if (th.t === "bomb") {
          if (!airS && Math.abs(dy) < 40 + 12 + reach && Math.abs(dx) < 40 + 18) return val - 280 * hurt * low;
        } else if (th.t === "boost") {
          if (!th.got && Math.abs(dy) < 44 + reach && Math.abs(dx) < 58) { th.got = true; val += boostV * w; boostS = T.boostTime; }
        } else if (th.t === "ramp") {
          if (!th.got && !airS && Math.abs(dy) < 46 + 10 + reach && Math.abs(dx) < T.rampHalf - 10) {
            th.got = true; airS = true; airTS = T.airTime; val += 9;
          }
        } else {                                        // a charge cell
          if (!th.got && (dx * dx) / (62 * 62) + (dy * dy) / (46 * 46) <= 1.1) { th.got = true; val += cellV * w; }
        }
      }

      // the field, each at its own pace on the line it holds now
      for (i = 0; i < m; i++) {
        f = sc.foes[i];
        pa = f.pace;
        if (f.match && f.ahead) pa = Math.max(pa, Math.min(multS, T.foeMatch));
        dy = f.p + base * pa * t - cp; dx = f.x - bxS;
        // a hunter steers into the craft, so it is given a wider berth
        if (!airS && Math.abs(dy) < T.rivalLong + 24 + reach && Math.abs(dx) < T.rivalHalf + 30 + (f.hunt ? 45 : 0)) return val - 330 * f.cost * hurt * low;
        if (Math.abs(dy) < 150 && Math.abs(dx) < 120) val -= 2.5;
        else if (f.hunt && Math.abs(dy) < 280 && Math.abs(dx) < 190) val -= 2.5;
      }
    }
    // a craft kept on the middle of its ribbon has both ways out
    return val - Math.abs(bxS - centreAt(bxS, cp)) * 0.04;
  }

  var lastSlow = -99;                // the round clock when the craft last crawled (gravel, a crash)

  return {
    step: function () {
      if (State !== "playing" || !items) return;
      if (mult < 0.6) lastSlow = runT;
      var sc = scene(), best = -1e9, bi = 0, i, v, first, cur = side;
      for (i = 0; i < PLANS.length; i++) {
        v = simulate(PLANS[i], sc);
        first = PLANS[i].k > 0 ? PLANS[i].a : PLANS[i].b;
        if (first === cur) v += 2.5;                    // no dithering between two equal futures
        if (v > best) { best = v; bi = i; }
      }
      touchSide = PLANS[bi].k > 0 ? PLANS[bi].a : PLANS[bi].b;
      apply();
    },
    focus: function () { return { x: Math.round(craftX()), y: Math.round(craftY()) }; },
    report: function () {
      return { ok: State === "playing" && shield >= 75 && hits <= 1 && runT - lastSlow > 9, shield: Math.round(shield), hits: hits, rank: rank,
               places: passed, cells: cells, boosts: boosts, dist: Math.round(dist), score: Math.floor(travel + pick) };
    }
  };
})();
