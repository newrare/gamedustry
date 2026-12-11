/* bridgessa's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the hands, the trick, the solver `S`) and plays through the game's
   own play().

   It is a watchable declarer, not a fast one. When it is South's or the
   dummy's turn it waits half a second (the eye finds the table), asks the
   game's own double-dummy solver what every legal card is worth to
   North-South and plays one of the best: the contract is made, finesses and
   ruffs come out as they would for a good player. It leads high and follows
   low among equal cards. A pick of favours is shown for about a second, then
   the rarest of the three is taken (a full rail keeps its favours). */
window.__PILOT = (function () {
  var PLAY_AFTER = 30, PICK_AFTER = 66, idle = 0, pickIdle = 0, lost = false;

  function choose() {
    var p = toPlay(), cards = trickCards(), opts, best = -1, pickC = -1, i, c, leading = !cards.length;
    opts = S.options(leader, cards);
    for (i = 0; i < opts.length; i++) if (legal(p, opts[i].c) && hands[p].indexOf(opts[i].c) >= 0 && opts[i].v > best) best = opts[i].v;
    for (i = 0; i < opts.length; i++) {
      c = opts[i].c;
      if (opts[i].v !== best || !legal(p, c) || hands[p].indexOf(c) < 0) continue;
      if (pickC < 0 || (leading ? rankOf(c) > rankOf(pickC) : rankOf(c) < rankOf(pickC))) pickC = c;
    }
    if (pickC < 0) pickC = lowest(legalCards(p));
    return { p: p, c: pickC };
  }

  function choosePick() {
    var lay = document.querySelector(".bs-pick.on");
    if (!lay) return;
    var keep = lay.querySelector(".btn");
    var perks = lay.querySelectorAll(".bs-perk"), best = null, bestR = -1, i, m;
    if (lay.classList.contains("bs-swap")) { if (keep) keep.click(); return; }
    for (i = 0; i < perks.length; i++) {
      m = /\br-(\d)\b/.exec(perks[i].className);
      if (m && +m[1] > bestR) { bestR = +m[1]; best = perks[i]; }
    }
    if (best) best.click();
  }

  return {
    step: function () {
      if (done || !hands) return;
      if (pick) {
        idle = 0;
        if (++pickIdle >= PICK_AFTER) { pickIdle = 0; choosePick(); }
        return;
      }
      pickIdle = 0;
      if (phase === "player" && !sel && !tipOpen) {
        if (++idle >= PLAY_AFTER) {
          idle = 0;
          var m = choose();
          if (m.c >= 0) play(m.p, m.c);
        }
      } else idle = 0;
      if (phase === "between" && betweenNext === "next") lost = true;
    },
    focus: function () { return { x: Math.round(Layout.cx), y: Math.round(L.cy) }; },
    report: function () {
      return { ok: !lost && lives >= 3 && !chanceUsed, score: score, lives: lives, deals: dealsMade, deal: dealIdx + 1, done: !!done };
    }
  };
})();
