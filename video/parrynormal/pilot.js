/* parrynormal's video pilot — injected by tools/video/shoot.mjs inside the
   Game module, just before its `return { reset: …`, so it reads the round's
   own state (the shield, the balls, the monsters, the spits) and plays it
   the way a thumb does: it turns the dial (`dialAngle`) and taps the hub
   (`launchBall`), never faster than a thumb can swing.

   Every step it ranks what is coming at the witch by how soon it arrives — a
   monster walking to the shield, a spit, one of her own blue balls falling
   back — and points the shield where the most urgent one will be. Aimed at a
   ball it lands on the notch (a perfect parry); aimed at a monster it throws
   it back. Whenever the shield faces a monster it launches a ball, and a
   super is fired when a crowd is close. */
window.__PILOT = (function () {
  var SWING = 11;           // rad/s the dial may turn at: a quick thumb
  var USE = { lightning: 1, wave: 1, meteor: 1, brew: 1, familiars: 1, moon: 1, banish: 1, broom: 1 };
  var lastSuper = -99;

  function speedOf(e) { return Math.max(30, e.def.speed * e.S.speed * P.speedScale); }

  /* the most urgent thing, as { a: angle to point the shield at, u: urgency, enemy: bool } */
  function pick() {
    var outer = P.shieldR + P.shieldW / 2, best = null, i, e, d, tc, u, a, dx, dy, v, vr, cand;
    function take(c) { if (!best || c.u > best.u) best = c; }
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (e.dead || e.under || e.tp || e.tpIn > 0) continue;
      d = dist(e.x, e.y, CX, CY);
      tc = Math.max(0.08, (d - outer - e.r) / speedOf(e));
      take({ a: Math.atan2(e.y - CY, e.x - CX), u: 1 / tc, enemy: true });
    }
    for (i = 0; i < spits.length; i++) {
      e = spits[i];
      dx = e.x - CX; dy = e.y - CY; d = Math.sqrt(dx * dx + dy * dy) || 1;
      v = Math.sqrt(e.vx * e.vx + e.vy * e.vy) || 1;
      if (e.vx * dx + e.vy * dy >= 0) continue;
      tc = Math.max(0.08, (d - outer - e.r) / v);
      take({ a: Math.atan2(e.y - CY, e.x - CX), u: 1.6 / tc, enemy: false });
    }
    for (i = 0; i < balls.length; i++) {
      e = balls[i];
      dx = e.x - CX; dy = e.y - CY; d = Math.sqrt(dx * dx + dy * dy) || 1;
      vr = (e.vx * dx + e.vy * dy) / d;
      if (vr >= 0 || d > outer + 170) continue;
      tc = Math.max(0.06, (d - outer - P.ballR) / -vr);
      cand = Math.min(tc, 0.3);
      take({ a: Math.atan2(e.y + e.vy * cand - CY, e.x + e.vx * cand - CX), u: (e.kind === "blue" ? 1.1 : 0.6) / tc, enemy: false });
    }
    return best;
  }

  function crowd() {
    var n = 0, i, e;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (!e.dead && !e.under && !e.tp && dist(e.x, e.y, CX, CY) < 430) n++;
    }
    return n;
  }

  return {
    step: function () {
      if (mode !== "play" || !enemies) return;
      var t = pick(), i, key, o = objOf();
      if (t) {
        var diff = wrap(t.a - dialAngle), lim = SWING / 60;
        dialAngle = wrap(dialAngle + clamp(diff, -lim, lim));
      }
      // a ball whenever the shield faces what it is aimed at
      if (ballCd <= 0 && countBalls("blue") < P.maxBlue && (!t || Math.abs(wrap(t.a - angle)) < 0.3)) launchBall();
      // a super when a crowd is close, or the last hearts are in danger
      if (time - lastSuper > 3 && !(o && o.nosuper) && (crowd() >= 3 || lives <= 1 && crowd() >= 1)) {
        for (i = 0; i < loadout.length; i++) {
          key = loadout[i];
          if (USE[key] && !(cds[key] > 0)) { fireSuper(i); lastSuper = time; break; }
        }
      }
    },
    focus: function () { return { x: CX, y: CY }; },
    report: function () {
      return { ok: mode !== "lost" && heartsLost <= 1, score: score, lives: lives, kos: kos, hearts: heartsLost, mode: mode, supers: supersUsed };
    }
  };
})();
