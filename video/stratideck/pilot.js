/* stratideck's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the camp's grid, the hand, the reach) and plays it through the game's
   own onDown / onMove / onUp: the same drag a finger makes, a card lifted from
   the hand and carried onto an enemy tile.

   It is a camera's player, not a strong one: it reads the face-down camp (the
   video is about the fights, not the bluff) and every turn sends the card that
   wins the duel the tightest — a precise win, a prisoner left standing — with
   the odd scout or sapper for variety. It never walks a card into a trap or a
   loss, never takes the flag (the round would end), and keeps wounds out of
   the picture. Between two moves it waits a short beat, then drags. The loop
   is sped up a little (Loop.rate): a duel is ~2.9 s at the game's own pace. */
window.__PILOT = (function () {
  var RATE = 1.4;                 // the game's clock while the pilot plays
  var THINK = 14;                 // frames of rest before a new drag (0.23 s)
  var DRAG = 20;                  // frames a drag takes (0.33 s)
  var ph = "idle", wait = 0, k = 0, plan = null, from = null, to = null;
  var focus = { x: 360, y: 640 }, moves = 0, tries = 0, dealt = false;

  /* THE ARMY OF THE TAKE. A fresh save fields its twelve best cards, which
     holds no sapper: the first trap the camp keeps would end the take on the
     commander's offer of surrender. The pilot deals its own twelve instead —
     a spread of grades up to the marshal, two sappers, the tiers a late camp
     asks — as conscripts with no id, so nothing of the barracks is touched. */
  var ARMY = [[10, 3], [9, 3], [8, 2], [7, 3], [7, 2], [6, 3], [6, 2], [5, 2], [5, 1], [4, 2], [3, 3], [3, 2]];
  function redeal() {
    var i;
    deck = [];
    for (i = 0; i < ARMY.length; i++) deck.push(card(ARMY[i][0], ARMY[i][1]));
    army0 = deck.slice();
    shuffle(deck);
    hand = [];
    refillHand(false);
  }

  function cellCentre(r, c) { return { x: cellX(c) + G.cw / 2, y: cellY(r) + G.ch / 2 }; }
  function slotCentre(i) { return { x: handX(i) + HAND_W / 2, y: G.handY + HAND_H / 2 }; }

  /* what a move is worth to the picture */
  function value(i, r, c) {
    var a = hand[i], foe = grid[r][c], v = judge(a, foe), s;
    switch (v.kind) {
      case "win":
        s = 100 + foe.rank * 5 - v.margin * 3;
        if (v.margin <= 1) s += 15;                       // a precise win
        if (v.hurt === "d") s += 20;                      // a prisoner left standing
        if (v.hurt === "a") s -= 70;                      // a wound in the picture
        return s;
      case "smash": return 80;
      case "clear": return 80;
      case "scout": return 30;
      case "flag": return foesLeft() <= 1 ? 50 : -1000;   // the flag ends the round
      case "tie": return -60;
      case "lose": return -200;
      case "trap": return -300;
      default: return -150;                               // an object's own effect
    }
  }

  function choose() {
    var best = null, bestV = -1e9, i, key, rc, v;
    for (i = 0; i < handSize; i++) {
      if (!hand[i] || !pickable(i)) continue;
      for (key in targets) {
        if (!targets.hasOwnProperty(key)) continue;
        rc = key.split(",");
        v = value(i, +rc[0], +rc[1]) + Math.random() * 12;
        if (v > bestV) { bestV = v; best = { i: i, r: +rc[0], c: +rc[1] }; }
      }
    }
    return best;
  }

  function ease(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }

  return {
    step: function () {
      if (ended || State !== "playing" || !grid) return;
      Loop.rate(RATE);
      if (!dealt) { dealt = true; redeal(); }
      if (sheet) return;
      if (ph === "idle") {
        if (turn || march || refills.length || returns.length) { wait = 0; return; }
        if (++wait < THINK) return;
        plan = choose();
        if (!plan) return;
        from = slotCentre(plan.i);
        to = cellCentre(plan.r, plan.c);
        focus = to;
        onDown({ x: from.x, y: from.y });
        ph = "drag"; k = 0;
      } else if (ph === "drag") {
        k++;
        var u = ease(Math.min(1, k / DRAG));
        var p = { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u };
        onMove(p);
        if (k >= DRAG) {
          onUp(p);
          ph = "idle"; wait = 0;
          if (turn) { moves++; tries = 0; } else if (++tries > 3) { selected = -1; drag = null; }
        }
      }
    },
    /* the action: the tile being struck, else where the next card is going */
    focus: function () { return { x: focus.x, y: focus.y }; },
    report: function () {
      return { ok: !ended && moves >= 2 && losses + ties <= 1, score: score, moves: moves, kills: kills, losses: losses };
    }
  };
})();
