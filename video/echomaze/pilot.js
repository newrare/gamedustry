/* echomaze's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the board (the true
   door, the crystal, the fence's tour) and plays the round through the game's
   own onDown / onMove / onUp: the same drag-and-release a finger makes.

   It plays a show and not a strong game. Every board it reads the maze, then
   fires its rack at a watchable pace: two wrong doors first, so the arcs fill
   the dark, then the true door, then what is left. A pulse that finds the way
   out ends the board — the pilot lets the callout land and starts a fresh one
   (the take's clock keeps running, so a take is a string of boards). It never
   fires the true door first, so a board is never a perfect read: that would
   end the round on its third star. When the crystal stands in the bay, the
   first pulse is spent on it, as a player does; when the fence is up, it holds
   its aim until the gap stands on the door it is firing at. */
window.__PILOT = (function () {
  var DT = 1 / 60;
  var SWEEP = 0.42;       // seconds a drag takes to swing onto its door
  var GAP = 0.3;          // seconds after a shot before the next drag starts
  var HOLD_MAX = 2.4;     // longest it waits for the fence's gap (it picks the door the gap reaches soonest, so it is short)
  var plan = null, planI = 0, stage = "idle", st = 0, from = null, to = null, boards = 0;

  function doorX(m) { return M.x0 + (mouthCol(m) + C.mouthW / 2) * M.cw; }

  function shuffle(a) {
    var i, k, t;
    for (i = a.length - 1; i > 0; i--) { k = Rand.int(0, i); t = a[i]; a[i] = a[k]; a[k] = t; }
    return a;
  }

  /* what the rack is spent on, in order: { x, y, door } */
  function makePlan() {
    var wrong = [], i, p = [], rest, n = queue;
    for (i = 0; i < MOUTHS; i++) if (i !== entryMouth) wrong.push(i);
    shuffle(wrong);
    if (crystal && crystal.alive && crystal.home === "bay")
      p.push({ x: crystal.x, y: crystal.y, door: -1 });
    p.push({ x: doorX(wrong[0]), y: M.y1, door: wrong[0] });
    p.push({ x: doorX(wrong[1]), y: M.y1, door: wrong[1] });
    p.push({ x: doorX(entryMouth), y: M.y1, door: entryMouth });
    rest = wrong.slice(2);
    while (p.length < n + 2 && rest.length) { i = rest.pop(); p.push({ x: doorX(i), y: M.y1, door: i }); }
    return p;
  }

  /* will a pulse fired now meet the gap on its door? (the fence's tour is read
     with the game's own timer, at the time the pulse gets there) */
  function gapOk(door) {
    var tt, idx, fr, d, n = surgeSeq ? surgeSeq.length : 0;
    if (!n || door < 0 || mouths[door].freed) return true;
    d = Math.sqrt(Math.pow(doorX(door) - cannon.x, 2) + Math.pow(M.y1 - cannon.y, 2)) / C.ballSpeed;
    tt = surgeT + d;
    idx = surgeI + Math.floor(tt / C.surgePeriod);
    fr = (tt % C.surgePeriod) / C.surgePeriod;
    return surgeSeq[idx % n] === door && fr > 0.14 && fr < 0.86;
  }

  /* on a fence board the doors cannot be taken in the plan's order (a door's
     gap comes round once in a tour of six): the next shot goes to the door the
     gap reaches soonest. The true door still waits for the third shot. */
  function pickSooner() {
    var i, j, t, best = -1, bestT = 1e9, s, d, n = surgeSeq ? surgeSeq.length : 0, a, idx, fr;
    if (!n) return;
    for (i = planI; i < plan.length; i++) {
      s = plan[i];
      if (s.door < 0) continue;
      if (s.door === entryMouth && planI < (plan[0].door < 0 ? 3 : 2)) continue;
      a = Math.sqrt(Math.pow(doorX(s.door) - cannon.x, 2) + Math.pow(M.y1 - cannon.y, 2)) / C.ballSpeed;
      for (t = SWEEP; t < 9; t += 0.05) {
        idx = surgeI + Math.floor((surgeT + t + a) / C.surgePeriod);
        fr = ((surgeT + t + a) % C.surgePeriod) / C.surgePeriod;
        if (surgeSeq[idx % n] === s.door && fr > 0.2 && fr < 0.8) break;
      }
      if (mouths[s.door].freed) t = SWEEP;
      if (t < bestT) { bestT = t; best = i; }
    }
    if (best > planI) { s = plan[planI]; plan[planI] = plan[best]; plan[best] = s; }
  }

  function aimPoint(x, y) { return { x: x, y: y }; }
  function currentAim() {
    return aimPoint(cannon.x + Math.cos(aimA) * 320, cannon.y + Math.sin(aimA) * 320);
  }

  function restart() { plan = null; planI = 0; stage = "idle"; st = 0; boards++; reset(); }

  return {
    step: function () {
      var s, p, k;
      if (!walls) return;
      st += DT;
      if (phase === "over") { if (endT >= 0.45) restart(); return; }
      if (phase === "recap") { if (recapT >= 2.55) restart(); return; }
      if (phase === "reveal") { plan = null; planI = 0; stage = "idle"; return; }
      if (phase !== "play") return;
      if (!plan) { plan = makePlan(); planI = 0; stage = "idle"; st = 0; }
      // nothing left to fire: the pulses in flight play out
      if (stage === "idle" && (queue <= 0 || planI >= plan.length)) return;
      s = plan[planI];
      if (stage === "idle") {
        if (st < GAP || clock - lastShot < C.shotCooldown) return;
        if (plan[planI].door >= 0) pickSooner();
        s = plan[planI];
        from = currentAim(); to = aimPoint(s.x, s.y);
        onDown(from); stage = "sweep"; st = 0;
      } else if (stage === "sweep") {
        k = Math.min(1, st / SWEEP); k = k * k * (3 - 2 * k);
        onMove({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
        if (st >= SWEEP) { stage = "hold"; st = 0; }
      } else if (stage === "hold") {
        onMove(to);
        if (gapOk(s.door) || st > HOLD_MAX) { onUp(to); planI++; stage = "idle"; st = 0; }
      }
    },
    focus: function () {
      // the maze's middle, leaning toward the pulses in flight
      var cx = (M.x0 + M.x0 + M.cols * M.cw) / 2, cy = (M.y0 + M.y1) / 2, n = 0, x = 0, y = 0, i;
      if (!balls) return { x: Math.round(cx), y: Math.round(cy) };
      for (i = 0; i < balls.length; i++) if (balls[i].alive && balls[i].inMaze) { x += balls[i].x; y += balls[i].y; n++; }
      if (n) { x /= n; y /= n; cx += (x - cx) * 0.35; cy += (y - cy) * 0.35; }
      return { x: Math.round(cx), y: Math.round(cy) };
    },
    report: function () {
      var playing = window.__WEB__ && window.__WEB__.state() === "playing";
      return { ok: !!playing, boards: boards, phase: phase, fired: fired, score: score };
    }
  };
})();
