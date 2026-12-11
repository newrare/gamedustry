/* gearball's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the gates, the switches, the arrivals, the marbles) and plays it
   through the game's own moves: unlock(gate) and moveSocket(arrival), which
   are what onDown() calls for a tap on a padlock and on an arrival.

   It plays the two things the player owes the machine:
   - the GATES: a locked gate is opened once its padlock has been seen for a
     moment (a queue and a burst read better than an instant release), at once
     when its queue is about to overflow, the one closest to overflowing first;
   - the SOCKET: the electric marble's whole route is readable, because only
     the electric marble flips a switch and only once it has passed. The pilot
     follows that route through the switches as they lie now (and the ferry
     gears, and the wheel) and moves the socket under the arrival it ends in.
   The two upgrade cards dealt by a charged socket are picked after a beat,
   a help or a score card over a risk.

   A take is made busy by moving the round's own clock `t` along the ramp
   (a level's lock rate, pour and tempo all rise with it), so the first
   second of a 5-minute ramp is already the machine of its last minutes. */
window.__PILOT = (function () {
  var JUMP = 0.85;                 // share of the ramp played before the first frame
  var GAP = 14;                    // steps between two taps (0.23 s): a finger, not a macro
  var SEE = 0.55;                  // seconds a padlock is left on before it is opened
  var KIND = { help: 0, score: 1, legend: 2, risk: 9 };
  var WARM = 14 * 60;              // steps of the take's warmup: a card pick belongs inside it
  var seen = null, cool = 0, pickWait = 0, picks = 0, taps = 0, moves = 0, peak = 0, steps = 0, lastPickAt = 0;

  // The arrival a marble standing on channel `id` ends in, through the switches as they lie.
  function routeEnd(id) {
    var ch = CH[id], guard = 0;
    while (ch && guard++ < 60) {
      if (ch.spill || ch.to === "sink") return null;
      if (ch.to === "wheel") ch = CH[L.wheel.out];
      else if (ch.ferK != null) ch = CH[L.fer[ch.ferK].out];
      else if (L.out[ch.to]) ch = CH[L.out[ch.to][sw[ch.to].dir]];
      else return ch.to;
    }
    return null;
  }

  // The electric marble on the machine (null while it is still in the feed gear).
  function electric() {
    var i, m;
    for (i = 0; i < marbles.length; i++) {
      m = marbles[i];
      if (m.e && !m.clone && (m.st === "track" || m.st === "wait" || m.st === "wheel" || m.st === "gate" || m.st === "fwait" || m.st === "ferry")) return m;
    }
    return null;
  }

  function target(m) {
    if (!m) return routeEnd(CH.top.id);
    if (m.st === "wheel") return routeEnd(L.wheel.out);
    if (m.st === "ferry" && m.fer) return routeEnd(m.fer.f.out);
    return m.ch && !m.ch.spill ? routeEnd(m.ch.id) : null;
  }

  // How urgent a locked gate is: a full queue first, then the one waiting longest.
  function urgency(g) {
    var load = gateLoad(g);
    return load / Math.max(1, g.cap) * 2 + g.lockAge * 0.2;
  }

  function pick() {
    var best = 0, bk = 99, i, k;
    for (i = 0; i < held.deal.length; i++) {
      k = KIND[held.deal[i].kind];
      if (k == null) k = 5;
      if (k < bk) { bk = k; best = i; }
    }
    take(best);
    picks++; lastPickAt = steps;
  }

  function play() {
    var i, g, bg = null, bu = -1, u, want, ready;
    // the gates first: a lost marble is a heart
    for (i = 0; i < gates.length; i++) {
      g = gates[i];
      if (!g.locked) continue;
      ready = g.lockAge >= SEE || gateLoad(g) >= g.cap - 1;
      if (!ready) continue;
      u = urgency(g);
      if (u > bu) { bu = u; bg = g; }
    }
    if (keys > 0 && lockedCount() >= 3) { useKey(); cool = GAP; return; }
    if (bg) { unlock(bg); taps++; cool = GAP; return; }
    // then the socket, under the arrival the electric marble ends in
    want = target(electric());
    if (want && boxes[want] && !isSocket(want)) { if (moveSocket(want)) { moves++; cool = GAP; } }
  }

  return {
    step: function () {
      if (!L || !stats || ended) return;
      if (seen !== stats) {
        // a new round: play on the ramp, and let the first padlock come soon
        seen = stats; cool = 0; pickWait = 0; picks = 0; taps = 0; moves = 0; peak = 0; steps = 0; lastPickAt = 0;
        t = Math.max(t, M.rampSeconds * JUMP);
        lockT = Math.min(lockT, 1.2);
      }
      steps++;
      if (held) { if (++pickWait > 3) pick(); return; }
      pickWait = 0;
      if (state !== "play") return;
      if (combo > peak) peak = combo;
      if (cool > 0) { cool--; return; }
      play();
    },
    // the action: the Dynamo's hub, where the combo, the sparks and the lightning of the machine
    // gather and the one object of the round that never moves (the marbles are many and small)
    focus: function () {
      if (L) return { x: Math.round(toDX(L.wheel.cx)), y: Math.round(toDY(L.wheel.cy)) };
      return { x: 360, y: 640 };
    },
    report: function () {
      return { ok: !!stats && !held && !pendingPick && lastPickAt < WARM - 30 && stats.heartsLost === 0 && stats.eWasted === 0 && !ended && hearts > 0,
               score: score, hearts: hearts, heartsLost: stats ? stats.heartsLost : -1, eOn: stats ? stats.eOn : -1,
               eWasted: stats ? stats.eWasted : -1, unlocks: taps, moves: moves, picks: picks, lastPickAt: lastPickAt, combo: combo, peak: peak,
               delivered: stats ? stats.delivered : -1 };
    }
  };
})();
