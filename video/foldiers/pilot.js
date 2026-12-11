/* foldiers' video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the regions, their troops, the convoys of the tick) and plays it
   through the game's own functions: the same orders a hand gives from the
   cards, sent with the same bell as the Send button.

   It is a plain, sensible general (the shape of tools/lab/bench-foldiers.mjs'
   pilot), slowed down so a turn can be watched: one decision every ~0.6 s —
   the reserve dropped on the front, then one attack after the other (every
   region that can pool enough troops marches on the target the pool
   outnumbers), then the interior marching toward the front — and then Send.
   It never attacks the stage's goal (the take is the middle of a conquest,
   not its end screen) and always leaves a garrison behind, so it is winning
   and never wiped. The camera follows the action: the front while the orders
   are given, the fights while the bell plays. */
window.__PILOT = (function () {
  var STEP = 1 / 60;
  var ZOOM = 1.0;                       // how close the camera stays on the front
  var GAP = Math.round(0.62 / STEP);    // one decision every 0.62 s
  var LEAD = Math.round(0.7 / STEP);    // the board is shown before the first order
  var TAIL = Math.round(1.0 / STEP);    // and the last order is read before Send
  var MAX_ATTACKS = 5;
  var n = 0, planTick = -1, planStart = 0, planAt = 0, nextAt = 0, used = {}, attacks = 0, finished = false, sent = false;
  var lookU = 0, lookV = 0, focusU = 0, focusV = 0, marched = false, camAt = -1;

  function goalOf() {
    var o = row.obj[0], r = M.roles;
    if (o[0] === "take") return r[o[1]] != null && o[1] !== "hiddenCap" && o[1] !== "farCap" ? r[o[1]] : r.redCap;
    if (o[0] === "wonder") return r.wonder;
    if (o[0] === "takeAll") return r.isles[0];
    return r.redCap;
  }

  function free(id) { return freeFoot(id) + freeCav(id); }
  function keepOf(r) {
    var t = 0;
    adj[r.id].forEach(function (k) { if (regions[k].owner > 1) t += regions[k].troops; });
    return Math.ceil(t / 1.8) + (r.capital ? 1 : 0);
  }
  function spare(r) { return free(r.id) - Math.max(1, keepOf(r)); }

  function distances(goal) {
    var dist = {}, q = [goal], c, i;
    dist[goal] = 0;
    while (q.length) {
      c = q.shift();
      for (i = 0; i < adj[c].length; i++) {
        var k = adj[c][i];
        if (dist[k] == null && canCross(c, k)) { dist[k] = dist[c] + 1; q.push(k); }
      }
    }
    return dist;
  }

  function send(from, to, k, mode) {
    var r = regions[from], c = newConvoy(to, mode || modeFor(from, to, "march"));
    c.cav = mode === "ship" ? 0 : Math.min(freeCav(from), k);
    c.foot = Math.min(k - c.cav, freeFoot(from));
    if (r.cannon && targetsBy(from, "fire", 1).indexOf(to) >= 0 && regions[to].owner !== 1) c.fire = true;
    if (c.foot + c.cav > 0 || c.fire) {
      (orders[from] = orders[from] || []).push(c);
      Sound.clip("order", 0.55);
      Fdirty = true;
      return true;
    }
    return false;
  }

  function reach(from, to) { return targetsBy(from, "march", 1).indexOf(to) >= 0 && isNb(from, to); }

  // one decision: true when it gave an order (or dropped the reserve), false when nothing is left to do
  function decide() {
    var goal = goalOf(), dist = distances(goal), i, r, t;
    // 1. the reserve lands on the region of ours nearest the goal
    if (!decide.dropped) {
      decide.dropped = true;
      if (reserve[1] > 0) {
        var drop = null;
        for (i = 0; i < regions.length; i++) {
          r = regions[i];
          if (canPlace(r.id) && (!drop || (dist[r.id] == null ? 99 : dist[r.id]) < (dist[drop.id] == null ? 99 : dist[drop.id]))) drop = r;
        }
        if (drop && placeReserve(drop.id, reserve[1])) { Sound.clip("bubble", 0.4); lookU = drop.tx; lookV = drop.ty; return true; }
      }
    }
    // 2. an attack: the nearest target our pooled neighbours outnumber (never the goal)
    if (attacks < MAX_ATTACKS) {
      var cands = regions.filter(function (x) {
        return x.owner !== 1 && x.id !== goal && adj[x.id].some(function (k) { return regions[k].owner === 1 && reach(k, x.id); });
      });
      cands.sort(function (a, b) {
        return (dist[a.id] == null ? 99 : dist[a.id]) - (dist[b.id] == null ? 99 : dist[b.id]) || a.troops - b.troops;
      });
      for (i = 0; i < cands.length; i++) {
        t = cands[i];
        var need = (t.troops + (t.palisade || t.owner > 1 ? 1 : 0)) * 1.25 + 1 + (t.capital ? 2 : 0);
        var src = adj[t.id].filter(function (k) { return regions[k].owner === 1 && !used[k] && spare(regions[k]) >= 1 && reach(k, t.id); });
        src.sort(function (a, b) { return spare(regions[b]) - spare(regions[a]); });
        var sum = 0, pick = [];
        src.forEach(function (k) { if (sum < need) { sum += spare(regions[k]); pick.push(k); } });
        if (sum < need || !pick.length) continue;
        pick.forEach(function (k) { used[k] = true; send(k, t.id, spare(regions[k])); });
        attacks++;
        lookU = t.tx; lookV = t.ty;
        return true;
      }
    }
    // 3. the rest marches toward the goal, a step a tick, leaving a garrison
    if (!marched) {
      marched = true;
      var any = false;
      regions.forEach(function (r2) {
        if (r2.owner !== 1 || used[r2.id] || spare(r2) < 2) return;
        if (adj[r2.id].some(function (k) { return regions[k].owner > 1; })) return;   // the front holds
        var best = -1;
        adj[r2.id].forEach(function (k) {
          if (regions[k].owner === 1 && canCross(r2.id, k) && dist[k] != null && (best < 0 || dist[k] < dist[best])) best = k;
        });
        if (best < 0 || (dist[best] == null ? 99 : dist[best]) >= (dist[r2.id] == null ? 99 : dist[r2.id])) return;
        if (send(r2.id, best, spare(r2), "march")) any = true;
      });
      if (any) return true;
    }
    return false;
  }

  function frontCentre() {
    var su = 0, sv = 0, k = 0;
    regions.forEach(function (r) {
      if (r.owner === 1 && adj[r.id].some(function (j) { return regions[j].owner !== 1; })) { su += r.tx; sv += r.ty; k++; }
    });
    return k ? { u: su / k, v: sv / k } : { u: cam.x, v: cam.y };
  }

  function follow(u, v) { focusU = u; focusV = v; camTo(u, v, ZOOM); }

  return {
    step: function () {
      if (!regions || !M || phase === "over" || finished) { if (phase === "over") finished = true; return; }
      n++;
      if (phase === "plan") {
        if (planTick !== tick) {                       // a new turn begins
          planTick = tick; planStart = n; planAt = n; nextAt = n + LEAD; used = {}; attacks = 0; marched = false; sent = false;
          decide.dropped = false;
          var fc = frontCentre();
          lookU = fc.u; lookV = fc.v;
          follow(fc.u, fc.v);
        }
        if (sent) return;
        // the troops of the output are still flying into the reserve: let them land first
        if (n >= nextAt && !(nextAt !== Infinity && inFlight("reserve") > 0 && n - planStart < Math.round(2.5 / STEP))) {
          if (decide()) { follow(lookU, lookV); nextAt = n + GAP; }
          else { nextAt = Infinity; planAt = n; }       // out of ideas: read, then send
        }
        if (nextAt === Infinity && n - planAt >= TAIL) { sent = true; startResolve(false); camAt = -1; }
      } else if (phase === "resolve") {
        // the camera goes where the fights are, else where the columns go
        if (camAt !== tick) {
          camAt = tick;
          var su = 0, sv = 0, k = 0, id;
          for (id in fights) { su += fights[id].u; sv += fights[id].v; k++; }
          if (!k) anim.forEach(function (m) { if (m.camp === 1 && m.p2) { su += m.p2[0]; sv += m.p2[1]; k++; } });
          if (k) follow(su / k, sv / k);
        }
      }
    },
    focus: function () {
      if (!M) return null;
      var p = scr(focusU || cam.x, focusV || cam.y);
      return { x: p.x, y: p.y };
    },
    report: function () {
      return { ok: !lost && phase !== "over" && !won, score: stat ? stat.captures : 0, tick: tick, lost: lost, won: won };
    }
  };
})();
