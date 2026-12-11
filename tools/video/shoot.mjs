/*
  tools/video/shoot.mjs — shoot one TAKE of a game: the raw footage a video is
  cut from.

  A take is the game's own web build (dist/itch/<slug>/index.html, one
  self-contained file) played in a headless Chrome under VIRTUAL TIME: the
  page's clock — its rAF loop, the motor's `dt`, the CSS animations of the HUD,
  the callouts and the menus, every timer — advances by exactly 1/fps between
  two captures, however long a capture takes. So a take is smooth at 60 fps on
  any machine, and the same seed plays the same take.

  Two kinds, named by video/<slug>/video.json:

    a LEVEL   `level: n` — the round of level n, played by the game's PILOT
              (video/<slug>/pilot.js, a hook injected inside the Game module
              that publishes window.__PILOT = { step, focus, report }). `warmup`
              seconds are played before the first frame is kept, so the
              burrow is already full when the camera rolls.
    a SCRIPT  `script: [...]` — the shell's own screens (the level map, a
              level's card), driven by steps: open-map, scroll, tap-level,
              tap, play, wait. `before` steps run on the wall clock before
              the camera rolls (`settle` waits for the save to stop moving),
              and `progress` writes a save first, so the map shows a board
              already climbed.

  What it writes, in dist/video/<slug>/takes/<id>-<lang>/:

    frames/00000.jpg …  1080x1920 (720x1280 design px at 1.5)
    take.json           fps, frame count, the focus track (where the action is,
                        per frame, in design px), the sound log and the pilot's
                        report
    sfx/<key>.<ext>     every sample the take played, once, as the game ships it

  The sound is not recorded (WebAudio runs on the wall clock): every sample the
  motor starts is LOGGED with its time, volume and rate at the one place all of
  them pass (the engine's `clip`), and the composer lays them back.
*/

import fs from "node:fs";
import path from "node:path";
import { openPage, sleep } from "./cdp.mjs";

var W = 720, H = 1280, DPR = 1.5;

/* Inside the motor: the one line every sample goes through, kit or clip. */
var SFX_ANCHOR = "var src = ASSETS.sounds[name]; if (!src) return;";
var SFX_HOOK = SFX_ANCHOR + " if (window.__VSFX) window.__VSFX(name, src, vol, rate);";

/* The web round's own chrome is not the game: the foot bar (its buttons, the
   star pill, the "!" log) and the notices — a "New: …" reads as a pop-up. */
var HIDE_ROUND = ["#web-ctls", "#lv-hud", "#nt-layer"];

function headJs(take, seed) {
  var pre = take.storage || {};
  return "<script>(function(){" +
    /* Under virtual time Chrome draws about three frames per 1/60 s budget,
       and each one moves rAF's timestamp by a whole 16.7 ms: a motor whose dt
       is read off that timestamp runs three times too fast while the CSS, the
       timers and performance.now() keep the real pace. Every rAF callback is
       handed performance.now() instead, the one clock the budget governs. */
    "var R=window.requestAnimationFrame.bind(window);" +
    "window.requestAnimationFrame=function(cb){return R(function(){cb(performance.now());});};" +
    // one seeded Math.random: the same seed shoots the same take
    "var s=" + ((seed * 2654435761) % 2147483647 || 1) + ";" +
    "Math.random=function(){s=s*16807%2147483647;return (s-1)/2147483646;};" +
    // the save the take starts from, written before any script reads it
    "var P=" + JSON.stringify(pre) + ";for(var k in P){try{localStorage.setItem(k,JSON.stringify(P[k]));}catch(e){}}" +
    // the sound log
    "window.__VLOG=[];window.__VSRC={};" +
    "window.__VSFX=function(n,src,v,r){if(!window.__VSRC[n])window.__VSRC[n]=src;" +
    "window.__VLOG.push({t:performance.now(),key:n,vol:v==null?1:v,rate:r==null?1:r});};" +
    "})();</script>";
}

/* The driver: hands the pilot one step per 1/60 s of the page's clock while a
   round is played, and runs the script steps the node side asks for. */
var DRIVER_JS = `<script>
(function () {
  var steps = 0, t0 = -1;
  function W() { return window.__WEB__; }
  function playing() { return W() && W().state() === "playing" && !(W().Enter.active && W().Enter.active()); }
  function tick() {
    requestAnimationFrame(tick);
    if (!playing() || !window.__PILOT) { t0 = -1; return; }
    var now = performance.now();
    if (t0 < 0) { t0 = now; steps = 0; }
    var due = Math.floor((now - t0) / (1000 / 60));
    while (steps < due) { steps++; window.__PILOT.step(W()); }
  }
  requestAnimationFrame(tick);

  function scroller() { return document.querySelector(".czm-scroll") || document.querySelector("#lv-scroll"); }
  function levelNode(n) {
    var all = document.querySelectorAll(".czm-nd"), i, ct;
    for (i = 0; i < all.length; i++) {
      ct = all[i].querySelector(".czm-ct");
      if (ct && ct.textContent.trim() === String(n)) return all[i];
    }
    return null;
  }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  /* where a level's node would sit at the middle of the scroller */
  function scrollFor(n) {
    var sc = scroller(), nd = levelNode(n);
    if (!sc || !nd) return null;
    var r = nd.getBoundingClientRect(), b = sc.getBoundingClientRect();
    return sc.scrollTop + (r.top + r.height / 2) - (b.top + b.height * 0.5);
  }
  window.__VDO = function (st) {
    var sc, from, to, t0s, dur;
    switch (st.do) {
      case "open-map": window.__LEVELS__.open(); return true;
      case "home": window.__VIEW__ && window.__VIEW__.home(); return true;
      case "play": window.__LEVELS__.play(st.level); return true;
      case "skip-enter": if (W().Enter.active()) W().Enter.skip(); return true;
      case "tap-level": { var nd = levelNode(st.level); if (!nd) return "no node for level " + st.level; nd.click(); return true; }
      case "tap": { var el = document.querySelector(st.selector); if (!el) return "nothing matches " + st.selector; el.click(); return true; }
      case "scroll":
        sc = scroller(); if (!sc) return "no scroller";
        from = st.from == null ? sc.scrollTop : (st.from === "bottom" ? sc.scrollHeight : st.from === "top" ? 0 : scrollFor(st.from));
        to = st.to === "bottom" ? sc.scrollHeight - sc.clientHeight : st.to === "top" ? 0 : scrollFor(st.to);
        if (to == null || from == null) return "no target for scroll";
        sc.scrollTop = from;
        t0s = performance.now(); dur = (st.s || 1) * 1000;
        (function go() {
          var k = Math.min(1, (performance.now() - t0s) / dur);
          sc.scrollTop = from + (to - from) * ease(k);
          if (k < 1) requestAnimationFrame(go);
        })();
        return true;
    }
    return "unknown step " + st.do;
  };
})();
</script>`;

function prepare(src, take, opts) {
  if (src.split(SFX_ANCHOR).length !== 2) throw new Error("the engine's clip line moved: update SFX_ANCHOR in tools/video/shoot.mjs");
  src = src.split(SFX_ANCHOR).join(SFX_HOOK);

  if (opts.pilot) {
    var at = src.indexOf(opts.pilot.anchor);
    if (at < 0) throw new Error("pilot anchor not found in the build: " + opts.pilot.anchor);
    src = src.slice(0, at) + opts.pilot.js + "\n    " + src.slice(at);
  }

  var hide = (take.level ? HIDE_ROUND : []).concat(take.hide || []);
  var css = "<style>" + (hide.length ? hide.join(", ") + " { display: none !important; }" : "") +
    // no caret, no cursor: a take is watched, not used
    " * { caret-color: transparent !important; cursor: none !important; }</style>";
  var head = src.indexOf("<head>") + 6;
  src = src.slice(0, head) + "\n" + headJs(take, opts.seed) + css + src.slice(head);
  var end = src.lastIndexOf("</body>");
  src = src.slice(0, end) + DRIVER_JS + "\n" + src.slice(end);
  return src;
}

async function waitFor(page, expr, what, tries) {
  for (var i = 0; i < (tries || 200); i++) {
    if (await page.evaluate(expr)) return;
    await sleep(150);
  }
  throw new Error("timed out waiting for " + what);
}

/* Wait for the page to stop writing its save: a screen that plays what the
   player earned (the map's stars, its secrets) keeps writing until it is
   done, however long that takes. */
async function settle(page, quiet, max) {
  var last = null, still = 0;
  for (var i = 0; i < max; i++) {
    await sleep(1000);
    var now = await page.evaluate("JSON.stringify(Object.keys(localStorage).sort().map(function (k) { return [k, localStorage.getItem(k)]; }))");
    still = now === last ? still + 1 : 0;
    last = now;
    if (still >= quiet) return;
  }
  throw new Error("the page never settled");
}

async function doStep(page, st) {
  var r = await page.evaluate("window.__VDO(" + JSON.stringify(st) + ")");
  if (r !== true) throw new Error("script step " + JSON.stringify(st) + ": " + r);
}

/*
  shootTake({ build, dir, take, lang, seed, fps, pilot }) → take.json's content
  `build` is the path of the self-contained web build, `dir` the take's folder.
*/
export async function shootTake(o) {
  var take = o.take, fps = o.fps || 60;
  var dir = o.dir;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, "frames"), { recursive: true });
  fs.mkdirSync(path.join(dir, "sfx"), { recursive: true });

  var html = prepare(fs.readFileSync(o.build, "utf8"), take, { seed: o.seed, pilot: take.level ? o.pilot : null });
  var file = path.join(dir, "page.html");
  fs.writeFileSync(file, html);

  var page = await openPage({ w: W, h: H, dpr: DPR, mobile: true, label: "video-shoot", log: o.verbose });
  try {
    await page.send("Page.navigate", { url: "file://" + file + "?first=0&force=1&lang=" + o.lang });
    // loading and the shell's boot run on the wall clock
    await waitFor(page, "!!(window.__WEB__ && window.__LEVELS__ && window.__WEB__.state() !== 'loading')", "the game to load");
    await sleep(1200);

    // the steps that set a scene before the camera rolls, on the wall clock
    for (var p of (take.before || [])) {
      if (p.do === "wait") await sleep(p.s * 1000);
      else if (p.do === "settle") await settle(page, p.quiet || 5, p.max || 180);
      else await doStep(page, p);
    }

    // from here the page's clock is ours
    await page.send("Emulation.setVirtualTimePolicy", { policy: "pause" });
    async function advance(ms) {
      var done = page.once("Emulation.virtualTimeBudgetExpired");
      await page.send("Emulation.setVirtualTimePolicy", { policy: "advance", budget: ms });
      await done;
    }

    /* Under virtual time a frame is only produced when something asks for
       one: a step nobody captures runs no rAF, and the game stands still. So
       a step that keeps nothing still captures one pixel. */
    async function tick() {
      await page.send("Page.captureScreenshot", { format: "jpeg", quality: 10, clip: { x: 0, y: 0, width: 1, height: 1, scale: 1 } });
    }

    if (take.level) {
      await doStep(page, { do: "play", level: take.level });
      await advance(50);
      await doStep(page, { do: "skip-enter" });
      // the warmup: the round runs, nothing is kept
      var warm = Math.round((take.warmup || 0) * fps);
      for (var w = 0; w < warm; w++) { await advance(1000 / fps); await tick(); }
    }

    var t0 = await page.evaluate("performance.now()");
    var script = (take.script || []).slice().sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    var total = Math.round(take.seconds * fps), focus = [];
    for (var f = 0; f < total; f++) {
      var now = f / fps;
      while (script.length && (script[0].at || 0) <= now + 1e-6) await doStep(page, script.shift());
      await advance(1000 / fps);
      var shot = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 92, optimizeForSpeed: true });
      fs.writeFileSync(path.join(dir, "frames", String(f).padStart(5, "0") + ".jpg"), Buffer.from(shot.data, "base64"));
      if (take.level) focus.push(await page.evaluate("window.__PILOT && window.__PILOT.focus ? window.__PILOT.focus() : null"));
      if (f % fps === 0) process.stdout.write("\r    " + path.basename(dir) + "  " + (f / fps) + " / " + take.seconds + " s   ");
    }
    process.stdout.write("\n");

    var log = await page.evaluate("JSON.stringify({ log: window.__VLOG, report: window.__PILOT && window.__PILOT.report ? window.__PILOT.report() : null, state: window.__WEB__.state() })");
    log = JSON.parse(log);
    var keys = {}, srcs = await page.evaluate("JSON.stringify(window.__VSRC)");
    srcs = JSON.parse(srcs);
    var sfx = log.log.filter(function (e) { return e.t >= t0; }).map(function (e) {
      if (!keys[e.key]) {
        var m = /^data:audio\/([a-z0-9]+);base64,(.*)$/.exec(srcs[e.key] || "");
        if (m) {
          var name = e.key.replace(/[^a-zA-Z0-9_-]/g, "_") + "." + (m[1] === "mpeg" ? "mp3" : m[1]);
          fs.writeFileSync(path.join(dir, "sfx", name), Buffer.from(m[2], "base64"));
          keys[e.key] = name;
        } else keys[e.key] = null;
      }
      return { t: +((e.t - t0) / 1000).toFixed(4), file: keys[e.key], vol: e.vol, rate: e.rate };
    }).filter(function (e) { return e.file; });

    var meta = {
      id: take.id, lang: o.lang, seed: o.seed, level: take.level || null, fps: fps, frames: total,
      width: W * DPR, height: H * DPR, design: { w: W, h: H },
      report: log.report, state: log.state, focus: take.level ? focus : null, sfx: sfx
    };
    fs.writeFileSync(path.join(dir, "take.json"), JSON.stringify(meta) + "\n");
    fs.rmSync(file);
    return meta;
  } finally {
    await page.close();
  }
}
