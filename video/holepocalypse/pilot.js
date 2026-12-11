/* holepocalypse's video pilot — injected by tools/video/shoot.mjs inside the
   Game module, just before its `return { reset: …`, so it reads the round's
   own state (the horde `mons`, the tee, the bag, the supers `slots`, the
   `holes`) and plays it the way a finger does: it sets the sight (`aim`), lets
   it swing toward the target for a third of a second, then releases it
   through the game's own onUp().

   The game is a shot-by-shot defence, so the pilot plays a shot at a time, one
   every 0.6-1 s while the bag has a ball:

     target  the zombie nearest the line (a boss and a runner weigh more),
             shot DIRECT at full power — the finger past LOB_R — so the ball
             rakes the fairway and bowls the horde over;
     hole    every fourth shot, when no zombie is about to cross the line, the
             hole: a LOB (finger between SPLIT_R and LOB_R) when it is 523 to
             950 px from the tee, a putt that comes to rest on it otherwise.
             A sunk hole is the shockwave, the spectacle of the game;
     supers  a charged super is tapped as soon as two zombies, or a boss,
             stand on the field.

   In a gun phase (the Rush super) the sight is held on the nearest zombie, as
   a held finger does. The take is clean while no flag was lost beyond one and
   the round is neither won nor lost. */
window.__PILOT = (function () {
  var AIM_FRAMES = 20;           // the sight's swing, in 1/60 s
  var fr = 0, state = "idle", wait = 40, t = 0, shots = 0, superAt = -999;
  var from = null, to = null, mode = "direct", holeShot = false, fx = 360, fy = 600;

  function live() {
    var out = [], i, m;
    for (i = 0; i < mons.length; i++) {
      m = mons[i];
      if (!m.dead && !(m.rise > 0) && m.y > TOP() + 20) out.push(m);
    }
    return out;
  }
  function threat(m) {
    var K = KINDS[m.kind];
    return m.y + (K.boss ? 260 : 0) + (m.kind === "runner" ? 160 : 0) - Math.abs(m.x - TEE_X) * 0.08;
  }
  function pickTarget(list) {
    var best = null, bv = -1e9, i, v;
    for (i = 0; i < list.length; i++) {
      v = threat(list[i]);
      if (v > bv) { bv = v; best = list[i]; }
    }
    return best;
  }

  // a point on the ray tee -> (x, y), `d` px from the tee
  function along(x, y, d) {
    var dx = x - TEE_X, dy = y - TEE_Y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: TEE_X + dx / l * d, y: TEE_Y + dy / l * d };
  }

  // the finger's end point for a shot at (x, y); `hole` asks for the hole's shot
  function plan(list, hole) {
    var tg, D, p, d;
    if (hole) {
      D = Math.hypot(hole.x - TEE_X, hole.y - TEE_Y);
      if (D >= 523 && D <= 950) {                     // a lob that lands on the hole
        p = (D - LOB_MIN) / (LOB_MAX - LOB_MIN);
        d = DEAD_ZONE + p * (LOB_R - DEAD_ZONE);
        mode = "lob";
        return along(hole.x, hole.y, clamp(d, SPLIT_R + 4, LOB_R - 4));
      }
      var v = climbTo(hole.x, hole.y);                // a putt that stops on the hole
      d = DEAD_ZONE + v.p * (LOB_R - DEAD_ZONE);
      if (d < SPLIT_R - 4) { mode = "direct"; return along(hole.x, hole.y, Math.max(d, DEAD_ZONE + 8)); }
    }
    tg = pickTarget(list);
    if (!tg) return null;
    mode = "direct";
    return along(tg.x, tg.y + 18, LOB_R + 40);
  }

  return {
    step: function () {
      var list, i, s, h, pt, f, e, c, n;
      fr++;
      if (over || won || ended || !mons || !slots) return;
      list = live();

      // the focus: the three zombies nearest the line, smoothed
      if (list.length) {
        list.sort(function (a, b) { return b.y - a.y; });
        n = Math.min(3, list.length); c = { x: 0, y: 0 };
        for (i = 0; i < n; i++) { c.x += list[i].x / n; c.y += list[i].y / n; }
        fx += (c.x - fx) * 0.08; fy += (c.y - fy) * 0.08;
      }

      // a charged super, when there is a horde to spend it on
      if (fr - superAt > 150 && (list.length >= 2 || bossRef)) {
        for (i = 0; i < slots.length; i++) {
          s = slots[i];
          if (!s.left && s.charge >= 1 && !s.hit) { superTap({ x: s.x, y: s.y }); superAt = fr; break; }
        }
      }

      // the gun (Rush): hold the sight on the nearest zombie, the game fires
      if (gunPhase()) {
        pt = list.length ? along(pickTarget(list).x, pickTarget(list).y, LOB_R + 40) : { x: TEE_X, y: TEE_Y - 400 };
        if (!aim) aim = { x: pt.x, y: pt.y, held: 0, autoT: 0, auto: false, mode: "direct" };
        aim.x = pt.x; aim.y = pt.y;
        state = "idle"; wait = 30;
        return;
      }
      if (aim && state === "idle") aim = null;          // the gun phase just ended

      if (state === "idle") {
        if (wait > 0) { wait--; return; }
        if (bag <= 0 || cool > 0 || !list.length) return;
        h = holes[0];
        // the hole every fourth shot, unless a zombie is about to cross the line
        f = shots % 4 === 3 && h && list[0].y < LINE() - 220 ? h : null;
        e = plan(list, f);
        if (!e) return;
        holeShot = !!f && mode === "lob" || !!f && Math.hypot(e.x - TEE_X, e.y - TEE_Y) < SPLIT_R;
        from = aim ? { x: aim.x, y: aim.y } : { x: TEE_X + (e.x < TEE_X ? 60 : -60), y: TEE_Y - 260 };
        to = e; t = 0; state = "aim";
        aim = { x: from.x, y: from.y, held: 0, autoT: 0, auto: false, mode: mode };
        return;
      }

      if (state === "aim") {
        if (!aim) { state = "idle"; wait = 10; return; }
        t++;
        // ease the sight toward the target, so the preview swings into place
        f = Math.min(1, t / AIM_FRAMES); f = f * f * (3 - 2 * f);
        aim.x = from.x + (to.x - from.x) * f;
        aim.y = from.y + (to.y - from.y) * f;
        // the target walked on: keep the sight on it
        if (t > AIM_FRAMES - 2 && mode === "direct" && !holeShot && list.length) {
          pt = plan(list, null);
          if (pt) { to = pt; aim.x = pt.x; aim.y = pt.y; }
        }
        if (t >= AIM_FRAMES) {
          onUp();
          shots++;
          state = "idle"; wait = 14 + Math.floor(Math.random() * 16);
          aim = null;
        }
      }
    },
    focus: function () { return { x: Math.round(fx), y: Math.round(fy) }; },
    report: function () {
      return { ok: !over && !won && flags >= 2 && phase !== "last", score: score, kills: kills, flags: flags,
               holes: holesSunk, shots: shots, bag: bag, won: won, over: over };
    }
  };
})();
