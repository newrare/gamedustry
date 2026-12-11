/* chainring's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the rings, the musical clock, the ring kinds) and plays it through
   the game's own onDown(): the tap a finger makes.

   The game is a rhythm game, so the pilot is a metronome with eyes: every
   step it reads the musical clock (Beat.beats()) and looks for the ring that
   wants a tap and lands within half a frame. It taps then, which grades
   Perfect (the window is 0.19 of a beat, a frame is 0.036). The rings it
   leaves alone are the ones the game itself says to leave alone (noTap: a
   dark ring, a dark part of a gap ring, a fragile ring that broke). A sticky
   ring is tapped twice by the same rule, since the game re-arms it for the
   beat it bursts on. The pilot never misses, so the combo climbs for the
   whole take and the counter is the show. */
window.__PILOT = (function () {
  var LEAD = 0.02;          // beats: tap when the ring is this close to landing
  var LATE = 0.12;          // beats: a ring this far past its landing is still tapped
  var steps = 0, taps = 0, b0 = -1, s0 = -1;

  return {
    step: function () {
      if (held || over || leaving || !rings) return;
      var now = Beat.beats(), i, r, d;
      if (b0 < 0) { b0 = now; s0 = steps; }
      steps++;
      for (i = 0; i < rings.length; i++) {
        r = rings[i];
        if (r.struck || r.done || noTap(r)) continue;
        d = r.hit - now;
        if (d <= LEAD && d > -LATE) { taps++; onDown(); return; }
      }
    },
    focus: function () { return { x: Math.round(ball ? ball.x : 360), y: Math.round(ball ? ball.y : 640) }; },
    report: function () {
      return { ok: stats.miss === 0 && !over, miss: stats.miss, combo: combo, best: bestCombo, score: score,
               taps: taps, beats: +(Beat.beats() - b0).toFixed(2), steps: steps - s0, over: !!over };
    }
  };
})();
