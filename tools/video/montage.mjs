/*
  tools/video/montage.mjs — a gameplay MONTAGE: the game in motion, no word.

  Built from the takes a storyboard names (`montage.pool`), on the music's
  beat, out of PHRASES — so one storyboard gives as many videos as there are
  seeds, each cut differently:

    flow    one take playing at its own pace, a slow push-in on the action
    burst   a run of hard cuts of a beat or half a beat, each from another
            take, each on a busy moment, each with a punch-in — ONCE a
            video, as its last phrase (the user's call: a flurry of flashes
            reads as a finale, and three of them read as noise)
    slow    a busy moment in slow motion (frames blended), close on the action
    map     the level map take, a little faster than life

  A BUSY moment is read off the take's own sound log: where the round fired
  the most samples, the most happened. Nothing in here knows a game.

  montage({ takes, pool, map, seed, beats, bpm, kind }) → scenes for
  compose.mjs, each { take, in, len, speed, zoom: [from, to], trans }.
*/

function rng(seed) {
  var s = (seed * 2654435761) % 2147483647 || 1;
  return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
}

/* the action of a take around t: samples fired in the window, by volume */
function busyness(take) {
  var len = take.frames / take.fps, step = 0.1, out = [];
  for (var t = 0; t < len; t += step) {
    var v = 0;
    take.sfx.forEach(function (e) { var d = Math.abs(e.t - t); if (d < 0.5) v += (e.vol || 0.5) * (1 - d / 0.5); });
    out.push(v);
  }
  return { step: step, len: len, v: out };
}

/* a busy moment of `take` lasting `dur` seconds of take, not used yet */
function pick(take, dur, used, r, at) {
  var b = take._busy || (take._busy = busyness(take)), best = null, bestV = -1, i, t, v;
  for (i = 0; i < 40; i++) {
    t = r() * Math.max(0.01, b.len - dur - 0.1);
    if (used.some(function (u) { return u.take === take.id && t < u.to && t + dur > u.from; })) continue;
    v = 0;
    for (var k = Math.floor(t / b.step); k < Math.min(b.v.length, (t + dur) / b.step); k++) v += b.v[k];
    v = v / Math.max(1, dur / b.step) + r() * 0.3;
    if (at === "peak") {
      var mid = Math.floor((t + dur / 2) / b.step);
      v = (b.v[mid] || 0) * 2 + v;
    }
    if (v > bestV) { bestV = v; best = t; }
  }
  if (best == null) best = r() * Math.max(0.01, b.len - dur - 0.1);
  used.push({ take: take.id, from: best, to: best + dur });
  return +best.toFixed(3);
}

var GRAMMAR = {
  /* TikTok and Shorts: rhythm changes every few seconds, the burst last */
  short: { open: "flow", weights: { flow: 3, slow: 2 }, flow: [6, 10], burst: [4, 8], slow: [4, 6], map: [6, 8] },
  /* a YouTube gameplay video: mostly long stretches of play */
  long:  { open: "flow",  weights: { flow: 6, slow: 1 }, flow: [12, 24], burst: [4, 8], slow: [4, 6], map: [8, 10] }
};

export function montage(o) {
  var r = rng(o.seed), beat = 60 / (o.bpm || 120), G = GRAMMAR[o.kind];
  var pool = o.pool.map(function (id) { var t = o.takes[id]; t.id = id; return t; });
  var map = o.map ? Object.assign(o.takes[o.map], { id: o.map }) : null;
  var used = [], scenes = [], left = o.beats, last = null, lastTake = null, mapDone = false;
  function between(a) { return a[0] + Math.floor(r() * (a[1] - a[0] + 1)); }
  function another() {
    var c = pool.filter(function (t) { return t.id !== lastTake; });
    var t = c[Math.floor(r() * c.length)];
    lastTake = t.id;
    return t;
  }
  function phrase(kind, beats) {
    var n, t, i, k, len;
    if (kind === "flow") {
      t = another();
      n = Math.min(left, between(G.flow), Math.floor((t.frames / t.fps - 0.2) / beat)); len = n * beat;
      scenes.push({ take: t.id, in: pick(t, len, used, r), len: len, speed: 1, zoom: [1, 1.12], trans: "flash" });
    } else if (kind === "burst") {
      n = Math.min(left, beats || between(G.burst));
      for (i = 0; i < n;) {
        k = (n - i >= 2 && r() < 0.35) ? 0.5 : 1;          // half-beat cuts, two at a time
        var reps = k === 0.5 ? 2 : 1;
        for (var j = 0; j < reps; j++) {
          t = another(); len = k * beat;
          scenes.push({ take: t.id, in: pick(t, len, used, r, "peak"), len: len, speed: 1,
                        zoom: [1.22 + r() * 0.1, 1.08], trans: "cut" });
        }
        i += k * reps;
      }
      n = i;
    } else if (kind === "slow") {
      n = Math.min(left, between(G.slow)); t = another(); len = n * beat;
      var sp = 0.4;
      scenes.push({ take: t.id, in: pick(t, len * sp, used, r, "peak"), len: len, speed: sp, zoom: [1.35, 1.5], trans: "flash", blend: true });
    } else {
      n = Math.min(left, between(G.map)); len = n * beat;
      scenes.push({ take: map.id, in: 0.3, len: len, speed: Math.min(1.25, (map.frames / map.fps - 0.4) / len), zoom: [1.04, 1], trans: "zoom" });
      mapDone = true;
    }
    left -= n; last = kind;
  }
  // the burst is kept for the end: its beats are set aside first
  var finale = between(G.burst);
  left -= finale;
  phrase(G.open);
  // the map comes once, somewhere in the first two thirds
  var mapAt = map ? o.beats * (0.25 + r() * 0.4) : -1;
  while (left > 0) {
    if (map && !mapDone && o.beats - finale - left >= mapAt && left >= G.map[0] + 4) { phrase("map"); continue; }
    var w = Object.assign({}, G.weights);
    if (Object.keys(w).length > 1) delete w[last];        // never the same phrase twice in a row
    if (left < 4) { phrase("flow"); continue; }
    var tot = 0, x, kind;
    for (kind in w) tot += w[kind];
    x = r() * tot;
    for (kind in w) { x -= w[kind]; if (x <= 0) break; }
    phrase(kind);
  }
  left = finale;
  phrase("burst", finale);
  return scenes;
}
