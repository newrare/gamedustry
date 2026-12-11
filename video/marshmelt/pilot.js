/* marshmelt's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the rocks, the body, the lava, the tuning) and plays it through the
   game's own onDown() / onUp(): the same tap a finger makes.

   It is a look-ahead player. While the body rides a rock it plays a shot at
   every bearing forward on the game's own flight rule (gravity, the walls, the
   magnets' pull, the geysers' lift) against the rocks where they will be, and
   scores the landing: a fresh rock pays what the game would pay it (higher is
   more, the chain multiplies), a rock already taken saves the body and breaks
   the chain, a fireball or a bomb is avoided, the lava is a heavy loss. It
   jumps as soon as a fresh rock is within reach, and at once when its own
   rock is about to melt, burn or blow. In mid-air it spends the recovery shot
   when the arc it is on lands on nothing. */
window.__PILOT = (function () {
  var DT = 1 / 40, NS = 72, ANGLES = 72, tick = 0, cool = 0;
  var tmp = { x: 0, y: 0 }, mag = { x: 0, y: 0 };

  // a rock `t` seconds from now: its lane's easing, its spin, kept between the walls
  function rockAt(rk, t, out) {
    var s = CONFIG.fallSettle, e = (1 - Math.exp(-s * t)) / s;
    out.x = clamp(rk.x + rk.drift * t + (rk.vx - rk.drift) * e, Layout.left + rk.r, Layout.right - rk.r);
    out.y = rk.y + rk.fall * t + (rk.vy - rk.fall) * e;
    out.rot = rk.rot + rk.spin * t;
  }

  // where the lava will stand for the next second or so: a surge is on its way up
  function lavaLine(x) {
    var up = 0;
    if (ROW && ROW.surge && (surge.ph === 1 || surge.ph === 2)) up = Math.max(0, surgeH() - surge.off);
    return surfaceAt(x) - up - 26;
  }

  function landed(rk, t, my) {
    var v, high, mult, life;
    if (rk.hot) return -160;
    if (rk.sp === "orb") v = 40;
    else if (rk.sp === "magnet") v = 70;
    else if (rk.sp === "crust") v = 8;
    else if (rk.used) v = 4 - combo * 6;
    else {
      high = clamp((Layout.bottom - my) / Layout.h, 0, 1);
      mult = Math.min(1 + combo * CONFIG.chainStep, CONFIG.chainMax);
      v = (CONFIG.baseScore + CONFIG.heightBonus * high) * mult + 20;
      if (rk.sp === "bomb") v -= 90;
      else if (rk.sp === "dust") v -= 30;
      else if (rk.sp === "shard") v -= 8;
    }
    life = (surfaceAt(rk.x) - rk.y - rk.r * 0.8) / Math.max(rk.vy, 40);
    return v + clamp(life, 0, 6) * 6 - t * 4;
  }

  /* One flight from (x, y) with velocity (vx, vy), `ign` the rock it left.
     Returns { v, t } — the value of where it ends. */
  function simulate(x, y, vx, vy, ign) {
    var list = [], saved = [], i, k, rk, st, t, v = null, ex, hit;
    var sx = mallow.x, sy = mallow.y, sa = mallow.ang;
    for (i = 0; i < rocks.length; i++) {
      rk = rocks[i];
      if (rk.sunk > 0 || rk === ign) continue;
      if (rk.sp === "magnet" && rk.cool > 0) continue;
      if (rk.armed && rk.fuse < 0.6) continue;
      list.push(rk); saved.push(rk.x, rk.y, rk.rot);
    }
    try {
      for (st = 0; st < NS && v === null; st++) {
        t = (st + 1) * DT;
        vy += CONFIG.gravity * DT;
        if (geysers.length && vy > -CONFIG.geyserMax && lift(x, t)) vy = Math.max(vy - CONFIG.geyserPush * DT, -CONFIG.geyserMax);
        if (magnets.length) { magnetPull(x, y, mag); vx += mag.x * DT; vy += mag.y * DT; }
        x += vx * DT; y += vy * DT;
        if (x < Layout.left + CONFIG.mallowR) { x = Layout.left + CONFIG.mallowR; vx = -vx * CONFIG.wallBounce; }
        if (x > Layout.right - CONFIG.mallowR) { x = Layout.right - CONFIG.mallowR; vx = -vx * CONFIG.wallBounce; }
        if (y < Layout.top + CONFIG.mallowR) { y = Layout.top + CONFIG.mallowR; vy = -vy * CONFIG.wallBounce; }
        mallow.x = x; mallow.y = y; mallow.ang = Math.atan2(vy, vx);
        for (k = 0; k < list.length; k++) {
          rk = list[k];
          rockAt(rk, t, tmp);
          rk.x = tmp.x; rk.y = tmp.y; rk.rot = tmp.rot;
          if (v === null && hits(rk)) v = landed(rk, t, y);
        }
        if (v === null && y + CONFIG.mallowR > lavaLine(x)) v = -600;
        // restore before the next step moves them again from their own start
        for (k = 0; k < list.length; k++) { list[k].x = saved[k * 3]; list[k].y = saved[k * 3 + 1]; list[k].rot = saved[k * 3 + 2]; }
      }
      if (v === null) v = -30 + clamp((Layout.bottom - y) / Layout.h, 0, 1) * 20;
    } finally {
      for (k = 0; k < list.length; k++) { list[k].x = saved[k * 3]; list[k].y = saved[k * 3 + 1]; list[k].rot = saved[k * 3 + 2]; }
      mallow.x = sx; mallow.y = sy; mallow.ang = sa;
    }
    return v;
  }

  // the best bearing from the body's place, for a shot of `host`'s strength
  function bestShot(host, ign) {
    var sp = jumpSpeed(host), best = -1e9, ba = -Math.PI / 2, i, a, v;
    for (i = 0; i < ANGLES; i++) {
      a = i / ANGLES * Math.PI * 2;
      v = simulate(mallow.x, mallow.y, Math.cos(a) * sp, Math.sin(a) * sp, ign);
      if (v > best) { best = v; ba = a; }
    }
    return { v: best, a: ba };
  }

  function shoot(a) {
    onDown({ x: mallow.x + Math.cos(a) * 220, y: mallow.y + Math.sin(a) * 220 });
    onUp();
    cool = 14;
  }

  return {
    step: function () {
      var host, shot, urgent, life, none;
      if (dead || !rocks || !mallow) return;
      tick++;
      if (cool > 0) { cool--; return; }
      host = mallow.host;
      if (host) {
        if (host.sp === "ice" || host.sp === "magnet") return;   // the rock throws the body on its own
        life = (lavaLine(host.x) - host.y - host.r * 0.5) / Math.max(host.vy, 40);
        urgent = host.hot || host.burning || life < 1.1 || (host.armed && host.fuse < 0.9) ||
                 (host.sp === "dust" && host.armed) || mallow.hold > 0.5;
        if (!urgent && (tick % 5 || mallow.land > 0.12)) return;
        shot = bestShot(host, host);
        if (shot.v >= 26 || (urgent && shot.v > -400)) shoot(shot.a);
      } else if (mallow.flying && mallow.air > 0 && tick % 6 === 0) {
        none = simulate(mallow.x, mallow.y, mallow.vx, mallow.vy, mallow.ignore);
        if (none >= 0) return;
        shot = bestShot(null, mallow.ignore);
        if (shot.v > none + 25) shoot(shot.a);
      }
    },
    focus: function () { return { x: Math.round(mallow.x), y: Math.round(mallow.y) }; },
    report: function () {
      return { ok: !dead && hitsTaken === 0, hits: hitsTaken, score: score, rocks: rocksHit, combo: bestCombo, dead: dead };
    }
  };
})();
