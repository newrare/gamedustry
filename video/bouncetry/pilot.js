/* bouncetry's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the board, the cannon, the switches) and plays it through the game's
   own onDown / onMove / onUp: the same drag and release a finger makes.

   The game is turn-based, so the pilot plays shot by shot:

     aim    it solves every angle of the cannon on a copy of the game's own
            ball physics (probe, reflect, the walls, the lava's pull, the
            switch banks, the pocket flood fill), twice: with no tap at all
            and with a reactive tap (see below), and scores the future by
            what the game would pay — the glass broken, times the combo the
            shot builds, the bonus panes and the pocket bonus. The best one
            is aimed with a short visible drag, so the sight swings, then
            released.
     flight the reactive tap: when the ball is free and a tap would shut it
            in a pocket that still holds glass (the very test the game makes
            with pocketOf), it taps; when the pocket it is in has no glass
            left it taps again half a second later instead of waiting for the
            game's own two-second blink.

   The last ball of the magazine is held, not fired, so a take never ends on
   the end screen: the sight sweeps instead. */
window.__PILOT = (function () {
  var STEP = 1 / 150;            // sim step: 6 px of a 900 px/s ball
  var TMAX = 12;                 // seconds of flight solved
  var ANGLE_STEP = 1;            // degrees between two candidate angles
  var mode = "none", lastPhase = "", mt = 0, plan0 = null, aim0 = 0, shots = 0, held = false;
  var tapCool = 0, emptyT = 0;
  var seen = null, seenMark = 0;   // reusable flood-fill stamps

  /* --- the pocket, on a copy of the board ------------------------------ */
  function vOpen(c, r, solid, sk) {
    var k = cells[r * G.cols + c];
    if (!k || !k.alive || k.fly || sk[r * G.cols + c]) return true;
    return k.ghost && k.group !== solid;
  }
  // the cells the ball can reach, or null when it can reach the lava
  function vPocket(x, y, solid, sk) {
    var r = Math.floor((y - G.y0) / G.ch), c, q, rr0, cc, i, nr, nc, nq, zone, stack;
    if (r >= G.rows) return null;
    c = clamp(Math.floor((x - G.x0) / G.cw), 0, G.cols - 1);
    r = Math.max(0, r);
    if (!seen || seen.length !== G.cols * G.rows) { seen = new Int32Array(G.cols * G.rows); seenMark = 0; }
    seenMark++;
    q = r * G.cols + c; zone = [q]; stack = [q]; seen[q] = seenMark;
    while (stack.length) {
      q = stack.pop(); rr0 = Math.floor(q / G.cols); cc = q % G.cols;
      if (rr0 === G.rows - 1) return null;
      for (i = 0; i < 4; i++) {
        nr = rr0 + (i === 0 ? -1 : i === 1 ? 1 : 0);
        nc = cc + (i === 2 ? -1 : i === 3 ? 1 : 0);
        nq = nr * G.cols + nc;
        if (nr < 0 || nc < 0 || nc >= G.cols || seen[nq] === seenMark || !vOpen(nc, nr, solid, sk)) continue;
        seen[nq] = seenMark; zone.push(nq); stack.push(nq);
      }
    }
    return zone;
  }
  function vHasGlass(zone, sk) {
    var i, r, c, dr, dc, k;
    for (i = 0; i < zone.length; i++) {
      r = Math.floor(zone[i] / G.cols); c = zone[i] % G.cols;
      for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) {
        k = cellAt(c + dc, r + dr);
        if (k && k.alive && !k.ghost && !k.fly && !sk[(r + dr) * G.cols + c + dc]) return true;
      }
    }
    return false;
  }
  function vNext(solid) { return groups === 1 ? (solid ? 0 : 1) : (solid === 1 ? 2 : 1); }

  /* --- one shot, solved --------------------------------------------------- */
  function simShot(a, reactive) {
    var R = C.ballR, o, sk = {}, hp = {}, solid0 = solidG, clock0 = clock, solid = solidG;
    var t = 0, n = 0, val = 0, chainN = 0, free = 0, idle = 0, inPocket = 0, cool = 0, emptyS = 0;
    var k, key, zone, ns, z2, cell, i, j, push;
    o = { x: cannon.x + Math.cos(a) * C.muzzle, y: cannon.y + Math.sin(a) * C.muzzle,
          vx: Math.cos(a) * C.ballSpeed, vy: Math.sin(a) * C.ballSpeed, r: R, pass: [], pulling: false, fire: 0 };

    function shield(kk) { return kk.kind === "shield" && kk.alive && (clock + kk.ph) % (C.shieldUp + C.shieldDown) < C.shieldUp; }
    function vbreak(kk, depth) {
      var kx = kk.r * G.cols + kk.c, ii, jj, nb;
      if (!kk || !kk.alive || kk.ghost || kk.fly || sk[kx]) return;
      sk[kx] = 1; chainN++; idle = 0; if (zone) inPocket++;
      // an early break is worth more: a take wants its glass falling now, not at the end
      val += C.colorScore[kk.tone] * comboMult(chainN) * (kk.bonus ? C.bonusMult : 1) * (1 + 0.8 * (1 - t / TMAX));
      if (kk.bonus === "row") { for (ii = 0; ii < G.cols; ii++) vbreak(cellAt(ii, kk.r), depth + 1); }
      else if (kk.bonus === "col") { for (ii = 0; ii < G.rows; ii++) vbreak(cellAt(kk.c, ii), depth + 1); }
      else if (kk.bonus === "bomb") {
        for (ii = -1; ii <= 1; ii++) for (jj = -1; jj <= 1; jj++) if (ii || jj) {
          nb = cellAt(kk.c + ii, kk.r + jj); if (nb && !shield(nb)) vbreak(nb, depth + 1);
        }
      }
      else if (kk.bonus === "multi") val += 120;
      else if (kk.bonus === "big") val += 30;
      else if (kk.bonus === "magnet") val += 60;
      else if (kk.bonus === "fire") { o.fire = C.fireSeconds; val += 30; }
    }
    function toggle() {
      solid = vNext(solid); solidG = solid; o.pass = [];
      for (j = 0; j < bricks.length; j++) {
        kk = bricks[j];
        if (kk.alive && isSolid(kk) && !sk[kk.r * G.cols + kk.c] && overlapsBrick(o, kk)) o.pass.push(kk);
      }
      cool = 0.35;
    }
    var kk;
    try {
      while (t < TMAX) {
        t += STEP; n++;
        if (n % 10 === 0) clock = clock0 + t;
        if (o.fire > 0) o.fire -= STEP;
        if (cool > 0) cool -= STEP;
        if (o.pulling) o.vy += C.pull * STEP;
        o.x += o.vx * STEP; o.y += o.vy * STEP;
        if (o.x - R < field.left)       { o.x = field.left + R;  reflect(o,  1, 0); }
        else if (o.x + R > field.right) { o.x = field.right - R; reflect(o, -1, 0); }
        if (o.y - R < field.top)        { o.y = field.top + R;   reflect(o, 0,  1); }
        if (o.y + R >= field.floor) break;
        solidG = solid;
        if (o.pass.length) {
          for (i = o.pass.length - 1; i >= 0; i--) if (!overlapsBrick(o, o.pass[i])) o.pass.splice(i, 1);
        }
        k = probe(o.x, o.y, R, sk, o);
        if (k) {
          if (o.fire > 0 && !k.ghost && !shield(k)) vbreak(k, 0);
          else {
            o.x += HIT.ux * (R - HIT.d + 0.5); o.y += HIT.uy * (R - HIT.d + 0.5);
            reflect(o, HIT.ux, HIT.uy);
            if (!k.ghost && !shield(k)) {
              key = k.r * G.cols + k.c;
              if (hp[key] == null) hp[key] = k.hp;
              hp[key]--; idle = 0;
              if (hp[key] <= 0) vbreak(k, 0);
            }
          }
        }
        // where the ball is, free or shut in: the game's own clock of the lava's pull
        if (n % 4 === 0) {
          zone = vPocket(o.x, o.y, solid, sk);
          if (!zone) { free += 4 * STEP; inPocket = 0; idle = 0; if (free > C.pullAfter) o.pulling = true; }
          else {
            idle += 4 * STEP; if (idle > C.stuckAfter) o.pulling = true;
          }
          if (reactive) {
            if (!zone) {
              cell = cells[Math.floor((o.y - G.y0) / G.ch) * G.cols + clamp(Math.floor((o.x - G.x0) / G.cw), 0, G.cols - 1)];
              if (cool <= 0 && !(cell && cell.ghost && cell.alive)) {
                ns = vNext(solid); z2 = vPocket(o.x, o.y, ns, sk);
                if (z2 && vHasGlass(z2, sk)) toggle();
              }
              emptyS = 0;
            } else if (solid && !vHasGlass(zone, sk)) {
              emptyS += 4 * STEP;
              if (emptyS >= 0.5) { val += C.pocketBonus * inPocket; inPocket = 0; toggle(); emptyS = 0; }
            } else emptyS = 0;
          }
        }
      }
    } finally { solidG = solid0; clock = clock0; }
    return val;
  }

  /* the best angle and policy for the board as it stands */
  function solveShot() {
    var lim = C.minAimDeg * Math.PI / 180, best = -1, bestA = -Math.PI / 2, bestR = false, a, v, r;
    for (a = -Math.PI + lim; a <= -lim + 1e-6; a += ANGLE_STEP * Math.PI / 180) {
      for (r = 1; r >= 0; r--) {
        v = simShot(a, !!r);
        if (v > best + (r ? -1e-6 : 1e-6)) { best = v; bestA = a; bestR = !!r; }
      }
    }
    return { a: bestA, reactive: bestR, value: best };
  }

  function pt(a) { return { x: cannon.x + Math.cos(a) * 320, y: cannon.y + Math.sin(a) * 320 }; }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function alive() { var i, n = 0; for (i = 0; i < balls.length; i++) if (balls[i].alive) n++; return n; }

  /* the flight: tap when a tap shuts the ball in glass, tap out when it is eaten */
  function flightStep() {
    var i, b, zone, saved, z2, cell;
    if (tapCool > 0) { tapCool -= 1 / 60; }
    if (!plan0 || !plan0.reactive || tapCool > 0) return;
    for (i = 0; i < balls.length; i++) {
      b = balls[i]; if (!b.alive) continue;
      zone = pocketOf(b);
      if (zone === null) {
        cell = cells[Math.floor((b.y - G.y0) / G.ch) * G.cols + clamp(Math.floor((b.x - G.x0) / G.cw), 0, G.cols - 1)];
        if (cell && cell.ghost && cell.alive) continue;
        saved = solidG; solidG = nextSolid();
        try { z2 = pocketOf(b); if (z2 && !pocketHasGlass(z2)) z2 = null; } finally { solidG = saved; }
        if (z2) { onDown({ x: b.x, y: b.y }); tapCool = 0.35; return; }
      }
    }
    // the pocket is eaten: the game's blink has started, cut it short
    if (releaseT >= 0 && releaseT < C.releaseDelay - 0.5 && solidG) { onDown({ x: 0, y: 0 }); tapCool = 0.35; }
  }

  return {
    step: function () {
      var k, p, s;
      if (cleared) return;
      if (phase !== lastPhase) {
        if (phase === "aim") { mode = "think"; mt = 0; plan0 = null; }
        if (phase === "flight") { mode = "fly"; tapCool = 0; emptyT = 0; }
        lastPhase = phase;
      }
      if (phase === "flight") { flightStep(); return; }
      if (phase !== "aim") return;
      mt += 1 / 60;
      if (mode === "think") {
        if (mt < 0.25) return;
        if (queue <= 1) { held = true; mode = "hold"; mt = 0; aim0 = aimA; return; }
        plan0 = solveShot(); aim0 = aimA; mode = "swing"; mt = 0;
        onDown(pt(aim0));
        return;
      }
      if (mode === "swing") {
        k = clamp(mt / 0.7, 0, 1);
        p = pt(aim0 + (plan0.a - aim0) * ease(k));
        onMove(p);
        if (k >= 1 && mt > 0.7 + 0.18) { mode = "gone"; shots++; onUp(p); }
        return;
      }
      if (mode === "hold") {
        // the last ball stays in the cannon: the sight sways, the round goes on
        if (!aiming) onDown(pt(aimA));
        s = Math.sin(mt * 1.3) * 0.7;
        onMove(pt(-Math.PI / 2 + s));
      }
    },
    focus: function () {
      var i, b;
      for (i = 0; i < balls.length; i++) { b = balls[i]; if (b.alive) return { x: Math.round(b.x), y: Math.round(b.y) }; }
      return { x: Math.round(cannon.x + Math.cos(aimA) * 260), y: Math.round(cannon.y + Math.sin(aimA) * 260) };
    },
    report: function () {
      var left = queue + alive();
      return { ok: !cleared && phase !== "over" && left >= 1 && shots >= 1 && !(window.__WEB__ && window.__WEB__.state() !== "playing"),
               score: score, shots: shots, left: left, held: held, broken: broken, total: total, phase: phase };
    }
  };
})();
