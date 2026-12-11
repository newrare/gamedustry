/* slipdeck's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the hand, the live card, the shoe, the rail) and plays it through
   the game's own onDown / onMove / onUp: the same drag a thumb makes.

   It is a sampling player. For each card it weighs two futures — keep it or
   bin it — by dealing the rest of the hand out of the real shoe a few dozen
   times, taking the best cards among the ones it could still see (the bins
   left buy it a longer look) and counting each with the game's own
   scoreHand(): chips x mult, the jokers on the rail, the pair floor, the
   curses. A bust or an overflowing chute is a heavy loss, so it plays safe
   and never throws a life away in a take. It thinks for about a third of a
   second per card, drags it across the table over a fifth of one, and takes
   the jokers of a pick that pay by themselves (a Fate joker needs a push up
   it does not make). */
window.__PILOT = (function () {
  var THINK = 18, DRAG = 13, PICK_WAIT = 78, SAMPLES = 40, REACH = 170;
  var BUST = 120, LAST_LIFE = 420, MAX_LOOK = 2, BIN_COST = 12;
  /* The jokers worth taking, best first: what pays by itself, what keeps a
     hand alive at a high pair floor, then the harmless ones. The Fate jokers
     (pushed up onto) and the ones that cost a life or a bin come last. */
  var LIKE = ["second", "collector", "lowbar", "court", "jolly", "veteran", "spade", "red", "even", "four",
              "goldbin", "ascetic", "lastword", "stairs", "keystone", "seat", "shortcut", "deep", "low",
              "croupier", "ante", "fireproof", "hothand", "smear", "exorcist", "seer", "charm", "third",
              "redeal", "ticket", "counter", "recycler", "heart", "greed",
              "compass", "reshuffle", "pocket", "rewind", "called"];

  var trace = [], lastBusts = 0, lastOver = 0, seed = 12345, think = 0, drag = null, pickF = 0, lastPick = null, decisions = 0;

  function nm(c) { return "A23456789TJQK".charAt(c.r) + "SHDC".charAt(c.s) + (c.curse ? "!" : "") + (c.mod ? "+" + c.mod.charAt(0) : ""); }
  function rnd() { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }

  /* what a full hand is worth right now, a bust a loss */
  function worth(cards) {
    var r = scoreHand(cards, true);
    return r.bust ? -(lives <= 1 ? LAST_LIFE : BUST) : r.total;
  }

  /* `cards` kept so far, `m` places still to fill, `b` bins still allowed:
     the mean of the best way to fill them out of m + b cards. The first of
     them is the next card of the deal (`upcoming`, fixed already); the others
     are drawn from the shoe. */
  function future(cards, m, b) {
    if (m <= 0) return worth(cards);
    var look = Math.min(MAX_LOOK, Math.max(0, b)), n = m + look, tot = 0, s, k, first = upcoming ? 1 : 0;
    n = Math.min(shoe.length + first, n);
    if (n < m) return worth(cards.concat(shoe.slice(0, m)));
    for (s = 0; s < SAMPLES; s++) {
      var pool = [], used = {};
      if (first) pool.push(upcoming);
      while (pool.length < n) {
        k = Math.floor(rnd() * shoe.length);
        if (used[k]) continue;
        used[k] = 1; pool.push({ r: shoe[k].r, s: shoe[k].s });
      }
      tot += bestOf(cards, pool, m, 0, []);
    }
    return tot / SAMPLES;
  }

  /* the best m of the pool, whichever they are */
  function bestOf(cards, pool, m, from, chosen) {
    if (chosen.length === m) return worth(cards.concat(chosen));
    var best = -1e9, i, v;
    for (i = from; i <= pool.length - (m - chosen.length); i++) {
      chosen.push(pool[i]);
      v = bestOf(cards, pool, m, i + 1, chosen);
      chosen.pop();
      if (v > best) best = v;
    }
    return best;
  }

  /* +1 to keep the live card, -1 to bin it */
  function choose() {
    var c = cur.card, cap = chuteCap(), left = HAND_SIZE - hand.length;
    var cost = c.curse ? (has("exorcist") ? -1 : 2) : 1;
    var keep = future(hand.concat([c]), left - 1, cap - chute);
    var bin;
    if (chute + cost > cap) bin = -(lives <= 1 ? LAST_LIFE : BUST) + future(hand, left, cap);
    else bin = future(hand, left, cap - chute - cost) - BIN_COST * cost;
    decisions++;
    trace.push("L" + CONFIG.level + " hand=" + hand.map(nm).join(" ") + " cur=" + nm(c) + " chute=" + chute + "/" + cap + " keep=" + Math.round(keep) + " bin=" + Math.round(bin) + " next=" + (upcoming ? nm(upcoming) : "-"));
    return keep >= bin ? 1 : -1;
  }

  function takePick() {
    var i, k, best = 99, at = 0, btns;
    if (pick.replace) {                       // a full row: keep it as it is
      btns = pick.node.querySelectorAll(".btn-plate");
      if (btns.length) btns[btns.length - 1].click();
      return;
    }
    for (i = 0; i < pick.deal.length; i++) {
      k = LIKE.indexOf(pick.deal[i]);
      if (k < 0) k = 90;
      if (k < best) { best = k; at = i; }
    }
    btns = pick.node.querySelectorAll(".sd-take");
    if (btns[at]) btns[at].click();
  }

  return {
    step: function () {
      var p;
      if (done || !hand) return;
      if (busts !== lastBusts) { trace.push("BUST"); lastBusts = busts; }
      if (overflows !== lastOver) { trace.push("OVERFLOW"); lastOver = overflows; }
      if (pick) {                             // a pick: let it be read, then take
        if (pick !== lastPick) { lastPick = pick; pickF = 0; }
        if (++pickF === PICK_WAIT) takePick();
        return;
      }
      lastPick = null;
      if (drag) {                             // a drag across the table, frame by frame
        drag.f++;
        p = { x: L.cardCX + drag.dir * REACH * Math.min(1, drag.f / (DRAG - 2)), y: L.cardCY };
        if (drag.f < DRAG) onMove(p); else { onUp(p); drag = null; think = 0; }
        return;
      }
      if (tally || tipOpen || State !== "playing" || !cur || cur["in"] < 1) { think = 0; return; }
      if (++think < THINK) return;
      drag = { dir: choose(), f: 0 };
      onDown({ x: L.cardCX, y: L.cardCY });
    },
    focus: function () { return { x: Math.round(L.cardCX || 360), y: Math.round(L.cardCY || 520) }; },
    report: function () {
      return {
        ok: busts === 0 && overflows === 0 && !done,
        score: score, hands: hands, busts: busts, overflows: overflows,
        lives: lives, jokers: jokersTaken, decisions: decisions, dead: done, trace: trace.slice(-30)
      };
    }
  };
})();
