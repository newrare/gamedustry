/* blight's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the wall, the rot, the loaded and the next bubble) and plays it with
   the game's own moves: aim, release (fire) and the swap.

   Every shot it looks at the aims across the whole fan, flies each of them on
   the game's own rule (the wall bounces, the first bubble touched, snapCell),
   and scores what the loaded bubble and the next one would do there: a match
   pays its size, bubbles cut off the ceiling pay more, a rainbow into the
   rot pays per bubble cured, a bubble that merely sticks is a small loss and
   one that sticks near the danger line a heavy one. It swaps when the other
   bubble is clearly better, then eases the aim over like a thumb, holds a
   beat and lets go. Nothing here is a strong player's trick: one shot about
   every second and a half, so each cluster has time to burst on screen. */
window.__PILOT = (function () {
  var phase = "wait", t = 0, target = 0, plan = null, lastShot = 0, shots = 0;
  var peak = 0;                                // the fullest the wall has been
  var STEP = SPEED / 60;                       // px a frame flies, as update() moves it

  // Where a ball fired at `ang` comes to rest: the cell it snaps into.
  function landing(ang) {
    var x = LX, y = LY, dx = Math.sin(ang) * STEP, dy = -Math.cos(ang) * STEP, i;
    for (i = 0; i < 400; i++) {
      x += dx; y += dy;
      if (x - R < 0) { x = R; dx = -dx; }
      else if (x + R > view.w) { x = view.w - R; dx = -dx; }
      if (y - R <= GRID_TOP || collideAt(x, y)) return snapCell(x, y);
    }
    return null;
  }

  // Count of cells still hanging from the ceiling once `gone` (a key map) is out.
  function fallen(gone) {
    var anchored = {}, q = [], r, c, i, cur, nb, k, total = 0, held = 0;
    for (c = 0; c < rowCols(0); c++)
      if (grid[0][c] !== null && !gone[key(0, c)]) { anchored[key(0, c)] = 1; q.push([0, c]); }
    while (q.length) {
      cur = q.shift(); nb = neighbors(cur[0], cur[1]);
      for (i = 0; i < nb.length; i++) {
        if (!validCell(nb[i][0], nb[i][1]) || grid[nb[i][0]][nb[i][1]] === null) continue;
        k = key(nb[i][0], nb[i][1]);
        if (anchored[k] || gone[k]) continue;
        anchored[k] = 1; q.push([nb[i][0], nb[i][1]]);
      }
    }
    for (r = 0; r < ROWS; r++)
      for (c = 0; c < rowCols(r); c++)
        if (grid[r][c] !== null && !gone[key(r, c)]) { total++; if (anchored[key(r, c)]) held++; }
    return total - held;
  }

  // The wall is thin once it has lost more than half of its fullest self.
  function thin() { return liveCount < Math.max(16, peak * 0.45); }

  // What the loaded (or the next) bubble is worth landing in `cell`.
  function worth(cell, color, isSup) {
    var saved = [], nb, i, r, c, tally = {}, best = -1, bestN = 0, v = 0, group, gone, same = 0;
    function put(rr, cc, col, sp) {
      saved.push([rr, cc, grid[rr][cc], sup[rr][cc]]);
      grid[rr][cc] = col; sup[rr][cc] = sp;
    }
    put(cell.r, cell.c, color, isSup);
    try {
      if (cellY(cell.r) + R >= DANGER_Y - 20) return -500;
      if (isSup) {
        i = cureTargets(cell).length;
        if (i > 0) return 28 * i + 20;
        nb = neighbors(cell.r, cell.c);
        for (i = 0; i < nb.length; i++) {
          r = nb[i][0]; c = nb[i][1];
          if (!validCell(r, c) || grid[r][c] === null || sup[r][c] || isRotten(r, c)) continue;
          tally[grid[r][c]] = (tally[grid[r][c]] || 0) + 1;
          if (tally[grid[r][c]] > bestN) { bestN = tally[grid[r][c]]; best = grid[r][c]; }
        }
        if (best < 0) return -30;               // a rainbow with nothing to dye it: keep it
        grid[cell.r][cell.c] = best; sup[cell.r][cell.c] = false;
        v -= 6;                                  // a rainbow is better saved for the rot
      }
      // the rainbows round it take its colour, as applyJoker does
      nb = neighbors(cell.r, cell.c);
      for (i = 0; i < nb.length; i++) {
        r = nb[i][0]; c = nb[i][1];
        if (validCell(r, c) && grid[r][c] !== null && sup[r][c]) put(r, c, grid[cell.r][cell.c], false);
      }
      group = floodGroup(cell.r, cell.c);
      if (group.length >= 3) {
        gone = {};
        for (i = 0; i < group.length; i++) gone[key(group[i].r, group[i].c)] = 1;
        // a full wall is cleared freely; a thin one is kept, so the take stays busy
        if (!thin()) return v + group.length * 10 + fallen(gone) * 12;
        return v + group.length * 6 + fallen(gone) * 2 - 70;
      }
      nb = neighbors(cell.r, cell.c);
      for (i = 0; i < nb.length; i++)
        if (validCell(nb[i][0], nb[i][1]) && grid[nb[i][0]][nb[i][1]] === grid[cell.r][cell.c] &&
            !sup[nb[i][0]][nb[i][1]]) same++;
      return v + (!thin() ? -8 : 20) + same * 5 - cell.r * 0.6;   // sticks: a pair is a set-up for the next
    } finally {
      while (saved.length) { i = saved.pop(); grid[i[0]][i[1]] = i[2]; sup[i[0]][i[1]] = i[3]; }
    }
  }

  function choose() {
    var best = null, a, cell, w, seen = {};
    for (a = -78; a <= 78; a += 1.5) {
      cell = landing(a * Math.PI / 180);
      if (!cell) continue;
      w = key(cell.r, cell.c);
      if (!seen[w]) {
        seen[w] = { cell: cell, a: a, now: worth(cell, ball.color, ball.sup),
                    nxt: worth(cell, nextColor, nextSuper) };
      }
    }
    var bestSwap = null, k;
    for (k in seen) if (!bestSwap || seen[k].nxt > bestSwap.nxt) bestSwap = seen[k];
    best = null;
    for (k in seen) if (!best || seen[k].now > best.now) best = seen[k];
    if (!best) return null;
    // the other bubble must be clearly better to be worth the trade
    if (bestSwap && bestSwap.nxt > best.now + 12) return { swap: true, a: bestSwap.a };
    return { swap: false, a: best.a };
  }

  function ready() {
    return !ended && !closing() && settled() && fieldY === 0 && !aiming && swapT <= 0 && !!grid;
  }

  return {
    step: function () {
      if (!grid || ended) return;
      t += 1 / 60;
      if (liveCount > peak) peak = liveCount;
      if (phase === "wait") {
        if (!ready() || t - lastShot < 0.25) return;
        plan = choose();
        if (!plan) return;
        if (plan.swap) { doSwap(); phase = "swapped"; t = 0; return; }
        target = plan.a * Math.PI / 180; aiming = true; phase = "aim"; t = 0;
      } else if (phase === "swapped") {
        if (t < 0.3) return;
        target = plan.a * Math.PI / 180; aiming = true; phase = "aim"; t = 0;
      } else if (phase === "aim") {
        var d = target - aimAngle, s = 5 / 60;
        if (Math.abs(d) > s) aimAngle += d > 0 ? s : -s;
        else { aimAngle = target; phase = "hold"; t = 0; }
      } else if (phase === "hold") {
        if (t < 0.1) return;
        aiming = false; fire(); shots++;
        phase = "wait"; lastShot = 0; t = 0;
      }
    },
    focus: function () {
      return { x: Math.round(view.w / 2), y: Math.round((GRID_TOP + LY) / 2) };
    },
    report: function () {
      return { ok: !ended && endPending === null && rotPct < 0.5 && lowestBubbleBottom() < DANGER_Y - 80 && shots > 3,
               score: score, shots: shots, rot: Math.round(rotPct * 100), ended: !!ended };
    }
  };
})();
