/* triverse's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the lane, the three ropes, the items ahead, the tuning) and plays it
   through the game's own switchLane() and jump(): the same hop and the same
   jump a swipe makes.

   It is a planner over the PROGRESS the camera is about to cover. Every hazard
   and pickup crosses the arrow at an exact progress, and a hop takes effect at
   once, so the next ~1300 px are cut into buckets of 50 and solved backwards:
   the state of a bucket is (rope, jump left in the air, hops since the last
   one), the moves are stay, hop left, hop right and jump, and a bucket is
   worth what the arrow's rope and height collect in it — a gem pays, a power
   pays more, a mine, a laser on the ground, a hole under a grounded arrow, a
   comet or a live rope on the arrow's rope are a heavy loss. The hop follows
   the game's own rule (the nearest rope in that direction, read where the
   ropes are at that bucket), a springboard throws the arrow like the game
   does, and what depends on the clock (a blinking mine, a pendulum, a comet)
   is read at the time the arrow gets there. The first move of the best plan
   is played; the plan is solved again every frame. */
window.__PILOT = (function () {
  var D = 50, N = 26, AIRB = 7, SINCE = 3;
  var HAZ = -1000, FALL = -900;
  var startLives = -1, lost = 0;

  /* seconds the camera needs to cover `dp` progress px at the speed ramp */
  function timeTo(dp) {
    var t = 0, p = 0, sp, st = 25;
    while (p < dp) {
      sp = T.speedMin + (T.speedMax - T.speedMin) * Math.min(1, (rampT + t) / T.ramp);
      t += st / sp; p += st;
    }
    return t;
  }
  function bucketOf(o) { return Math.max(0, Math.ceil(o / D) - 1); }

  /* the rope a hop in `dir` (-1 left, 1 right) reaches from `l` at progress p,
     by the game's rule in switchLane: the nearest one more than 12 px that way */
  function neighbour(l, dir, p) {
    var cx = pathX(l, p), bi = -1, bd = 1e9, i, x, d;
    for (i = 0; i < 3; i++) {
      if (i === l) continue;
      x = pathX(i, p);
      d = (x - cx) * dir;
      if (d > 12 && d < bd) { bd = d; bi = i; }
    }
    return bi;
  }

  function plan() {
    var gain = [], pads = [], nb = [], b, l, a, i, k, it, o, bi, t, tm, v, x, sp, cost, ghostOn, c, m, s0, dir;
    var lockB = Math.min(SINCE, Math.max(1, Math.ceil(0.075 * speed / D)));
    var shieldCost = shield ? -250 : HAZ;

    for (b = 0; b < N; b++) {
      gain.push([[0, 0], [0, 0], [0, 0]]);
      pads.push([]);
      nb.push([[neighbour(0, -1, camP + b * D), neighbour(0, 1, camP + b * D)],
               [neighbour(1, -1, camP + b * D), neighbour(1, 1, camP + b * D)],
               [neighbour(2, -1, camP + b * D), neighbour(2, 1, camP + b * D)]]);
      /* a loop flown to its end pays: a little for every bucket spent inside one */
      for (l = 0; l < 3; l++) {
        if (pathSeg(paths[l], camP + b * D + D * 0.5).k === 3) { gain[b][l][0] += 9; gain[b][l][1] += 9; }
      }
    }
    function put(b, l, a, v) { if (b >= 0 && b < N) gain[b][l][a] += v; }
    function putBoth(b, l, v) { put(b, l, 0, v); put(b, l, 1, v); }

    for (i = 0; i < items.length; i++) {
      it = items[i];
      o = it.p - camP;
      if (it.type === "break") {
        if (it.p + it.len < camP - 20 || o > N * D) continue;
        for (b = 0; b < N; b++) {
          // the bucket is (b*D, (b+1)*D]: a hole under any of it, with a little margin
          if (b * D <= o + it.len + 20 && (b + 1) * D >= o - 20) put(b, it.path, 0, FALL);
        }
        continue;
      }
      if (o <= 0 || o > N * D) continue;
      bi = bucketOf(o);
      t = timeTo(o);
      ghostOn = ghostT > t;
      cost = ghostOn ? 0 : shieldCost;
      switch (it.type) {
        case "gem":
          if (it.air) put(bi, it.path, 1, 18);
          else if (magnetT > t) for (l = 0; l < 3; l++) putBoth(bi, l, 22);
          else putBoth(bi, it.path, 22);
          break;
        case "star":
          if (magnetT > t) for (l = 0; l < 3; l++) putBoth(bi, l, 100);
          else putBoth(bi, it.path, 100);
          break;
        case "x2": putBoth(bi, it.path, mult > 1 ? 10 : 55); break;
        case "shield": putBoth(bi, it.path, shield ? 8 : 110); break;
        case "magnet": putBoth(bi, it.path, 70); break;
        case "ghost": putBoth(bi, it.path, 70); break;
        case "slow": putBoth(bi, it.path, 12 + 30 * Math.min(1, rampT / T.ramp)); break;
        case "void": putBoth(bi, it.path, ghostOn ? 0 : -70); break;
        case "mine": putBoth(bi, it.path, cost); break;
        case "blink":
          if (((runT + t) / it.period + it.ph) % 1 < CONFIG.rule.blinkOn) putBoth(bi, it.path, cost);
          break;
        case "laser":
          for (l = 0; l < 3; l++) put(bi, l, 0, cost);
          break;
        case "pendulum":
          for (l = 0; l < 3; l++) {
            x = pathX(it.path, it.p) + (pathX(it.b, it.p) - pathX(it.path, it.p)) *
                (0.5 - 0.5 * Math.cos((runT + t) * it.w + it.ph));
            if (Math.abs(x - pathX(l, it.p)) < 90) putBoth(bi, l, cost);
          }
          break;
        case "comet":
          if (it.hit) break;
          m = Math.round(o * speed / (speed + it.v));        // where the comet and the arrow meet
          for (k = -1; k <= 1; k++) putBoth(bucketOf(Math.max(1, m)) + k, it.path, ghostT > timeTo(m) ? 0 : shieldCost);
          break;
        case "pad":
          pads[bi].push(it);
          break;
      }
    }
    if (elec && !elec.hit) {
      for (b = 0; b < N; b++) {
        if ((b + 1) * D >= elec.p0 - camP + speed * 0.3 && b * D <= elec.p1 - camP && !(ghostT > timeTo(b * D))) put(b, elec.rope, 0, shieldCost);
      }
    }

    // the solve: V[b][lane][air][since], backwards
    var V = [], nxt = null, cur, ns, nl, na, best, mv, val, ba;
    for (b = N; b >= 0; b--) {
      cur = [];
      for (l = 0; l < 3; l++) {
        cur.push([]);
        for (a = 0; a <= AIRB; a++) {
          cur[l].push([]);
          for (s0 = 0; s0 <= SINCE; s0++) cur[l][a].push(0);
        }
      }
      if (b < N) {
        for (l = 0; l < 3; l++) for (a = 0; a <= AIRB; a++) for (s0 = 0; s0 <= SINCE; s0++) {
          best = -1e9;
          // moves: 0 stay, 1 hop left, 2 hop right, 3 jump
          for (mv = 0; mv < 4; mv++) {
            nl = l; na = a; ns = Math.min(SINCE, s0 + 1); val = 0;
            if (mv === 1 || mv === 2) {
              if (s0 < lockB) continue;
              nl = nb[b][l][mv - 1];
              if (nl < 0) continue;
              ns = 1; val -= 3;
            } else if (mv === 3) {
              if (a > 0) continue;
              na = AIRB; val -= 6;
            }
            val += gain[b][nl][na > 0 ? 1 : 0];
            // a springboard under the arrow throws it onto the next rope, in the air
            for (i = 0; i < pads[b].length; i++) {
              if (pads[b][i].path !== nl) continue;
              dir = pads[b][i].dir;
              k = neighbour(nl, dir, pads[b][i].p);
              if (k >= 0) nl = k;
              na = AIRB;
              break;
            }
            val += nxt[nl][Math.max(0, na - 1)][ns];
            if (val > best + (mv === 0 ? 0 : 1)) { best = val; if (b === 0) ba = mv; }
          }
          cur[l][a][s0] = best;
          if (b === 0 && l === lane && a === air0() && s0 === since0(lockB)) V.mv = ba;
        }
      }
      nxt = cur;
    }
    return V.mv || 0;
  }
  function air0() {
    return airborne() ? Math.min(AIRB, Math.floor((T.jumpLen - (camP - jumpP)) / D) + 1) : 0;
  }
  function since0(lockB) { return switchLock > 0 ? 0 : SINCE; }

  return {
    step: function () {
      if (!items || !paths) return;
      if (startLives < 0) startLives = lives;
      if (lives < startLives) lost = 1;
      if (falling || lives <= 0) return;
      var mv = plan();
      if (mv === 1) switchLane(-1);
      else if (mv === 2) switchLane(1);
      else if (mv === 3) jump();
    },
    focus: function () { return { x: Math.round(arrowX), y: Math.round(arrowY) }; },
    report: function () {
      return { ok: !lost && lives > 0 && lives === startLives, lives: lives, startLives: startLives, score: score,
               dist: Math.round(dist), chain: bestChain, level: CONFIG.level || 0 };
    }
  };
})();
