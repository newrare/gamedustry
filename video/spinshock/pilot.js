/* spinshock's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the player's top, the rivals, the spin, the tap cooldown) and plays
   it through the game's own onDown(): the same tap a finger makes.

   The game is one tap on the impact, scored on the gap between the two shells
   (px). The pilot taps a rival that is CLOSING IN the first frame its gap is
   inside the perfect window (CONFIG.gapPerfect), so nearly every tap is gold
   and the wave catches whatever else is in reach. A top that is already
   leaving (just repelled, or thrown) is never tapped at, and a tap at nothing
   is never made: no whiff. When the spin runs low it takes a wider window
   (great, then the whole reach) rather than let the top blow apart in a take. */
window.__PILOT = (function () {
  var minSpin = 1, taps = 0;

  function lead(maxGap) {
    var best = 1e9, i, f, g, any = false;
    for (i = 0; i < foes.length; i++) {
      f = foes[i];
      if (f.dead) continue;
      g = gapOf(f);
      // closing: the gap shrank since the last step (a fresh top has no memory yet)
      var closing = f._pg == null || g < f._pg - 0.01;
      f._pg = g;
      if (g <= maxGap && closing && g < best) { best = g; any = true; }
    }
    return any ? best : -1;
  }

  return {
    step: function () {
      if (phase !== "spin" || !foes) return;
      if (spin < minSpin) minSpin = spin;
      var win = CONFIG.gapPerfect - 2;
      if (spin < 0.18) win = CONFIG.reach - 4;
      else if (spin < 0.38) win = CONFIG.gapGreat - 4;
      var g = lead(win);        // always walks the list, so every top remembers its gap
      if (g >= 0 && cooldown <= 0) { taps++; onDown(); }
    },
    focus: function () { return { x: Math.round(player.x), y: Math.round(player.y) }; },
    report: function () {
      return { ok: phase === "spin" && minSpin > 0.08, minSpin: Math.round(minSpin * 100) / 100,
               spin: Math.round(spin * 100) / 100, score: score, taps: taps, perfects: perfects,
               combo: combo, bestCombo: bestCombo, crashes: crashes };
    }
  };
})();
