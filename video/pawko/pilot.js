/* pawko's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the hand, the pegs, the gates, the wave) and plays it through the
   game's own onDown / onMove / onUp: the same drag a finger makes.

   A turn-based player, at a watchable pace. In the `choose` state it waits a
   beat, picks a card of the hand the way a sensible player would — pegs first
   to build the board, then the waves that pay, the charms early, Last call on
   the last wave only — then carries it from its slot to the column of the
   board that holds the most special pegs (and keeps away from a penalty exit),
   and lets go there. The wave then falls on its own. */
window.__PILOT = (function () {
  var steps = 0, phase = "idle", wait = 0, path = null, at = 0, pick = -1, played = 0, lastWave = -1;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* What a card is worth to play now: the board is built first (peg cards),
     the one-wave cards pay once it is, a charm is best early, Last call and
     Copy have their own moment. A card the game would refuse scores nothing. */
  function specials() {
    var n = 0, i;
    for (i = 0; i < pegs.length; i++) if (!pegs[i].dead && pegs[i].type !== "classic") n++;
    return n;
  }

  function worth(key) {
    var def = CARDS[key], last = wave + 1 === P.waves, v;
    if (key === "lastCall") return last ? 30 : -1;
    if (def.kind === "meta") return lastPlayed && CARDS[lastPlayed].kind !== "meta" && wave >= 1 ? 6 : -1;
    if (key === "allIn") return -1;               // turns the edge exits into penalties: never on camera
    if (def.kind === "peg") v = specials() < 14 ? 16 : 5;   // a bare board first: it is what the balls play on
    else if (def.kind === "charm") v = wave < 3 ? 9 : 4;
    else v = wave < 1 ? 3 : 8;                    // a wave card pays once the board has specials on it
    if (key === "encore" || key === "twins" || key === "balls" || key === "rain") v += 4;   // more balls, a busier board
    if (def.mult) v += 7;                         // a Mult card is what a good hand builds
    if (key === "echo" || key === "mirror") v -= specials() < 14 ? 14 : 2;   // copiers need specials to copy
    return v + Math.random() * 3;
  }

  function chooseCard() {
    var best = -1, bi = -1, i, v;
    for (i = 0; i < 5; i++) {
      if (!hand[i].key || hand[i].used) continue;
      v = worth(hand[i].key);
      if (v > best) { best = v; bi = i; }
    }
    return bi;
  }

  /* the column of the board the wave should fall from */
  function chooseX() {
    var best = -1e9, bx = view.w / 2, x, i, p, v, g;
    for (x = BL + 80; x <= BR - 80; x += 20) {
      v = 0;
      for (i = 0; i < pegs.length; i++) {
        p = pegs[i];
        if (p.dead || p.type === "classic" || p.type === "spike") continue;
        if (Math.abs(p.x - x) < 80) v += 1 - Math.abs(p.x - x) / 100;
      }
      v -= Math.abs(x - view.w / 2) * 0.02;       // the middle has the jackpot
      for (g = 0; g < 5; g++) if (gates[g].val < 0 && Math.abs(gates[g].cx - x) < 140) v -= 2;
      v += Math.random() * 1.5;
      if (v > best) { best = v; bx = x; }
    }
    return bx;
  }

  /* a drag from the slot to the board, eased, in steps of the page's clock */
  function plan(i) {
    var x0 = cardX(i) + CARD_W / 2, y0 = DECK_Y + CARD_H / 2;
    var x1 = chooseX(), y1 = BOARD_TOP + 120, n = 20, k, e, pts = [];
    for (k = 0; k <= n; k++) {
      e = k / n; e = e * e * (3 - 2 * e);
      pts.push({ x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e - Math.sin(e * Math.PI) * 30 });
    }
    return pts;
  }

  return {
    step: function () {
      steps++;
      if (!hand || ended || zoom) return;
      if (phase === "idle") {
        if (state !== "choose") { wait = 0; return; }
        if (wave !== lastWave) { lastWave = wave; wait = rnd(0.1, 0.3) * 60; }
        if (wait > 0) { wait--; return; }
        pick = chooseCard();
        if (pick < 0) return;
        path = plan(pick); at = 0;
        phase = "drag";
        onDown(path[0]);
        return;
      }
      if (phase === "drag") {
        if (state !== "choose") { phase = "idle"; drag = null; return; }
        at++;
        if (at < path.length) { onMove(path[at]); return; }
        onUp(path[path.length - 1]);
        if (state === "choose") {                 // refused: try another card next step
          wait = 20;
        } else played++;
        phase = "idle";
      }
    },
    /* the action: the middle of the balls that fall, the board otherwise.
       Kept 230 px from the frame's sides: the subject box is 220 px each way,
       and a lone ball on the edge would push it out of the phone onto the
       trailer's captions. */
    focus: function () {
      var n = 0, x = 0, y = 0, i;
      if (balls) for (i = 0; i < balls.length; i++) { if (balls[i].dead) continue; x += balls[i].x; y += balls[i].y; n++; }
      if (n) return { x: Math.round(clamp(x / n, 230, view.w - 230)), y: Math.round(y / n), w: wave, s: state };
      return { x: Math.round(view.w / 2), y: Math.round(BOARD_TOP + 400), w: wave, s: state };
    },
    report: function () {
      return { ok: !ended && state !== "finish" && played > 0, score: Math.round(score), wave: wave, state: state, played: played, goal: target };
    }
  };
})();
