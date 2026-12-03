#!/usr/bin/env node
/*
  bench-chainring — what a frame and a tap of chainring cost, layer by layer.

  A rhythm game is judged on two numbers a phone cannot hide: how long a frame
  takes (a dropped frame is a ring that jumps) and how long the TAP takes (the
  handler runs before the hit is heard or seen). This plays the game's own web
  build (dist/itch/chainring/index.html, single file) in a headless Chrome on a
  phone's viewport, with a pilot that taps every ring on its beat, and prints
  both, per biome — each biome is another ground and another ring design.

    layers   (default) software raster, the loop driven by hand: the round is
             played forward to a mid-round state, then each layer of the frame
             is drawn N times with a forced flush — ground, rings, counter,
             ball, juice, floating values — and the whole frame beside them.
             Area- and path-bound work: the RATIOS transfer to a phone, the
             milliseconds do not (tools/lab/bench-raster.mjs says why).
    --hits   the loop running in real time under a CPU throttle (--cpu=6):
             what the tap handler costs on the main thread (script and the
             layout it forces), what a frame's script costs, and the main
             thread's style / layout totals per second of play.

  USAGE
    node tools/build/build.mjs --target=web --dest=itch --game=chainring
    node tools/lab/bench-chainring.mjs                 # every biome, layers
    node tools/lab/bench-chainring.mjs --levels=4,22   # these levels only
    node tools/lab/bench-chainring.mjs --q=0           # at the governor's lowest level (0, 1, 2)
    node tools/lab/bench-chainring.mjs --shot=/tmp/cr  # and keep the last frame of each level as a PNG
    node tools/lab/bench-chainring.mjs --hits --cpu=6
    node tools/lab/bench-chainring.mjs --gov --soft --levels=4   # watch the governor step (slow raster)
*/

import { spawn } from "node:child_process";
import { reap, sweep, reportSweep } from "./chrome.mjs";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.resolve(new URL("../..", import.meta.url).pathname);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const a = argv.find((x) => x.startsWith("--" + k + "="));
  return a ? a.split("=").slice(1).join("=") : d;
};
const GOV = argv.includes("--gov");
const HITS = argv.includes("--hits") || GOV;
// --off=tap,pop,hud,text: the pilot does not tap / no callout / no HUD write / no floating value
const OFF = opt("off", "").split(",").filter(Boolean);
// The fourth level of each biome: both of its rules are dealt there.
const LEVELS = opt("levels", "4,10,16,22,28").split(",").map((n) => parseInt(n, 10));
const CPU = parseFloat(opt("cpu", "6"));
const SECS = parseFloat(opt("secs", "16"));
const N = parseInt(opt("n", "40"), 10);
const VW = parseInt(opt("vw", "412"), 10), VH = parseInt(opt("vh", "915"), 10), DPR = parseFloat(opt("dpr", "2.625"));

/* ---------------- injected page code ---------------------------------- */

const SEED_JS = `<script>(function(){var s=1013904223;Math.random=function(){s=s*16807%2147483647;return (s-1)/2147483646;};})();</script>`;

// The motor, handed out from inside its closure (in front of the bootstrap).
const HOOK_MOTOR = `
  window.__H = { startGame: startGame, Loop: Loop, Input: Input, Layout: Layout, Pop: Pop, Fx: Fx, HUD: HUD,
    ctx: ctx, view: view, Enter: Enter, Beat: Beat, Sound: Sound, Music: Music, Game: Game,
    frameUpdate: frameUpdate, frameRender: frameRender, state: function () { return State; } };
`;
// The game's own renderers and state (in front of the Game module's return).
const HOOK_GAME = `
    window.__G = { drawGround: drawGround, drawRing: drawRing, drawCounter: drawCounter, drawBall: drawBall,
      counterAt: counterAt, noTap: noTap, ballColor: ballColor, MAXWIN: MAXWIN,
      rings: function () { return rings; }, ball: function () { return ball; },
      combo: function () { return combo; }, held: function () { return held; },
      over: function () { return over; }, bio: function () { return BIO.name; },
      gov: function () { return "q" + Q + " ground q" + Qg + (QPIN ? " pinned" : "") + (gov.probe ? " probing" : "") + " fast " + gov.fast; },
      unpin: function () { QPIN = false; } };
`;

const DRIVER_JS = `<script>
(function () {
  function H() { return window.__H; }
  function G() { return window.__G; }

  // Tap every ring that wants a tap, on its beat (within eps beats past it).
  function pilot(eps, onTap) {
    var g = G(), h = H(), rings = g.rings(), now = h.Beat.beats(), i, r;
    if (g.held()) return;
    for (i = 0; i < rings.length; i++) {
      r = rings[i];
      if (r.struck || r.done || g.noTap(r)) continue;
      if (r.kind === "phantom") continue;                 // not shown yet
      if (now >= r.hit - eps && now <= r.hit + 0.15) { onTap(); return; }
    }
  }

  window.__start = function (level) {
    var h = H();
    h.Sound.setMuted(true); h.Music.setMuted(true);       // Beat runs off dt: deterministic
    window.__LEVELS__.play(level);
    return h.state();
  };
  window.__playing = function () { return H().state() === "playing"; };

  /* layers: play forward by hand, then time each layer with a forced flush */
  window.__layers = function (secs, n) {
    var h = H(), g = G(), c = h.ctx, i, out = {};
    h.Loop.stop();
    if (h.Enter.skip) h.Enter.skip();
    function step() { pilot(0.02, function () { h.Game.onDown({ x: h.Layout.cx, y: h.Layout.cy }); }); h.frameUpdate(1 / 60); }
    for (i = 0; i < Math.round(secs * 60); i++) { step(); if (i % 20 === 0) h.Pop.clear(); }
    function flush() { c.getImageData(0, 0, 1, 1); }
    function time(fn, reps) {
      var t0 = performance.now(), k;
      for (k = 0; k < reps; k++) { fn(); flush(); }
      return (performance.now() - t0) / reps;
    }
    h.frameRender(); flush();
    var idle = time(function () {}, n);
    // the whole frame, the round moving under it (hits, flames, bursts included)
    var t0 = performance.now();
    for (i = 0; i < n * 3; i++) { step(); h.frameRender(); flush(); }
    out.frame = (performance.now() - t0) / (n * 3) - idle;
    h.Pop.clear();
    var beat = h.Beat.pulse(1), now = h.Beat.beats(), rings = g.rings();
    out.ground = time(function () { g.drawGround(beat); }, n) - idle;
    out.rings = time(function () {
      for (var k = 0; k < rings.length; k++) if (!rings[k].gone) g.drawRing(rings[k], Math.max(1, rings[k].r), false, now);
    }, n) - idle;
    out.counter = time(function () { g.drawCounter(g.counterAt(), g.ballColor(), beat); }, n) - idle;
    out.ball = time(function () { g.drawBall(g.ballColor(), beat); }, n) - idle;
    h.Fx.burst(360, 700, { color: "#ffffff", count: 40, speed: 1, size: 6, life: 9 });
    out.fx = time(function () { h.Fx.render(); }, n) - idle;
    h.Pop.text(360, 600, "+120", { color: "#ffd43b", size: 22, life: 9, tier: 1 });
    h.Pop.text(300, 700, "Perfect", { color: "#ffd43b", size: 40, life: 9, tier: 2 });
    out.floats = time(function () { h.Pop.canvas(); }, n) - idle;
    out.idle = idle; out.nrings = rings.length; out.combo = g.combo(); out.bio = g.bio();
    out.canvas = c.canvas.width + "x" + c.canvas.height;
    return out;
  };

  /* hits: real time, the loop running; the pilot taps from inside the frame */
  window.__hits = function (secs) {
    var h = H(), g = G(), taps = [], upd = [], ren = [], stamps = [], t, off = ${JSON.stringify(OFF)};
    if (h.Enter.skip) h.Enter.skip();
    if (off.indexOf("pop") >= 0) h.Pop.show = function () { return null; };
    if (off.indexOf("text") >= 0) h.Pop.text = function () {};
    if (off.indexOf("hud") >= 0) { h.HUD.setScore = h.HUD.punch = h.HUD.setLeft = function () {}; }
    h.Loop.start(function (dt) {
      stamps.push(performance.now());
      if (off.indexOf("tap") < 0) pilot(0.0, function () {
        t = performance.now();
        h.Game.onDown({ x: h.Layout.cx, y: h.Layout.cy });
        taps.push(performance.now() - t);
      });
      t = performance.now(); h.frameUpdate(dt); upd.push(performance.now() - t);
    }, function () { t = performance.now(); h.frameRender(); ren.push(performance.now() - t); });
    var muts = {};
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var n = list[i].target; if (n.nodeType !== 1) n = n.parentNode;
        var k = list[i].type + ":" + (list[i].attributeName || "") + " " + (n ? (n.id ? "#" + n.id : "." + String(n.className).split(" ")[0]) : "?");
        muts[k] = (muts[k] || 0) + 1;
      }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    window.__muts = muts;
    return new Promise(function (res) {
      setTimeout(function () {
        function stat(a) {
          if (!a.length) return { n: 0, mean: 0, p95: 0, max: 0 };
          var s = a.slice().sort(function (x, y) { return x - y; }), sum = 0, i;
          for (i = 0; i < a.length; i++) sum += a[i];
          return { n: a.length, mean: sum / a.length, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] };
        }
        var d = [], i;
        for (i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
        res({ muts: muts, taps: stat(taps), update: stat(upd), render: stat(ren), frame: stat(d), combo: g.combo(), bio: g.bio() });
      }, secs * 1000);
    });
  };
})();
</script>`;

/* ---------------- CDP -------------------------------------------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome(profileDir) {
  const flags = ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profileDir,
    "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--no-first-run",
    "--allow-file-access-from-files", "--force-device-scale-factor=1", "--window-size=" + VW + "," + VH, "about:blank"];
  if (!HITS || argv.includes("--soft")) flags.splice(1, 0, "--disable-gpu");
  const child = spawn(CHROME, flags, { stdio: "ignore" });
  reap(child, { label: "bench-chainring" });
  const portFile = path.join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) {
      const t = fs.readFileSync(portFile, "utf8").split("\n");
      if (t[0]) return { child, port: parseInt(t[0], 10) };
    }
    await sleep(100);
  }
  throw new Error("Chrome did not open a debugging port");
}

let onTrace = null;
async function traceStart(client) {
  await client.send("Tracing.start", {
    transferMode: "ReturnAsStream",
    traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "cc", "gpu", "viz"],
                   recordMode: "recordAsMuchAsPossible" },
  });
}
// Total ms by event name, top-level complete events only where it matters.
async function traceStop(client) {
  const done = new Promise((res) => { onTrace = res; });
  await client.send("Tracing.end");
  const { stream } = await done;
  onTrace = null;
  let text = "";
  for (;;) {
    const r = await client.send("IO.read", { handle: stream, size: 8 * 1024 * 1024 });
    text += r.base64Encoded ? Buffer.from(r.data, "base64").toString("utf8") : r.data;
    if (r.eof) break;
  }
  await client.send("IO.close", { handle: stream });
  const parsed = JSON.parse(text), events = parsed.traceEvents || parsed, sum = {}, cnt = {}, worst = {};
  for (const e of events) {
    if (e.ph !== "X" || typeof e.dur !== "number") continue;
    sum[e.name] = (sum[e.name] || 0) + e.dur / 1000;
    cnt[e.name] = (cnt[e.name] || 0) + 1;
    worst[e.name] = Math.max(worst[e.name] || 0, e.dur / 1000);
  }
  return Object.keys(sum).map((k) => ({ name: k, ms: sum[k], n: cnt[k], worst: worst[k] })).sort((a, b) => b.ms - a.ms);
}

async function cdp(port) {
  const info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 1; const pending = new Map(); let sid = null;
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
    } else if (msg.method === "Tracing.tracingComplete" && onTrace) { onTrace(msg.params);
    } else if (msg.method === "Page.screencastFrame") {
      send("Page.screencastFrameAck", { sessionId: msg.params.sessionId }, sid).catch(() => {});
    }
  };
  function send(method, params, session) {
    const i = id++;
    ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId: session }));
    return new Promise((res, rej) => pending.set(i, { res, rej }));
  }
  return { send, setSid: (s) => { sid = s; }, close: () => ws.close() };
}

function prepare(tmpDir) {
  const file = path.join(ROOT, "dist/itch/chainring/index.html");
  if (!fs.existsSync(file)) throw new Error("no dist/itch/chainring — run: node tools/build/build.mjs --target=web --dest=itch --game=chainring");
  let src = fs.readFileSync(file, "utf8");
  const put = (anchor, code) => {
    const i = src.indexOf(anchor);
    if (i < 0) throw new Error("anchor not found: " + anchor);
    src = src.slice(0, i) + code + src.slice(i);
  };
  put("return { reset: reset, onDown: onDown, update: update, render: render,", HOOK_GAME);
  put("function startGame() {", HOOK_MOTOR);
  const head = src.indexOf("<head>");
  src = src.slice(0, head + 6) + "\n" + SEED_JS + src.slice(head + 6);
  src = src.replace("</body>", DRIVER_JS + "\n</body>");
  const out = path.join(tmpDir, "chainring.html");
  fs.writeFileSync(out, src);
  return out;
}

/* ---------------- run -------------------------------------------------- */

reportSweep(sweep("bench-chainring-"));
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bench-chainring-"));
const page = prepare(tmpDir);
const chrome = await launchChrome(path.join(tmpDir, "profile"));
const client = await cdp(chrome.port);
const t = await client.send("Target.createTarget", { url: "about:blank" });
const at = await client.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
const sid = at.sessionId;
client.setSid(sid);
await client.send("Page.enable", {}, sid);
await client.send("Runtime.enable", {}, sid);
await client.send("Performance.enable", {}, sid);
await client.send("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: DPR, mobile: true }, sid);
await client.send("Page.startScreencast", { format: "jpeg", quality: 5, maxWidth: 120, maxHeight: 220, everyNthFrame: 1 }, sid);

const ev = async (expr, awaitPromise) => {
  const r = await client.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: !!awaitPromise }, sid);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + JSON.stringify(r.exceptionDetails.exception || ""));
  return r.result ? r.result.value : undefined;
};
const metrics = async () => {
  const m = {};
  for (const x of (await client.send("Performance.getMetrics", {}, sid)).metrics) m[x.name] = x.value;
  return m;
};
const f2 = (v) => v.toFixed(2).padStart(8);

async function load(level) {
  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 }, sid);
  await client.send("Page.navigate", { url: "file://" + page + "?first=0&force=1&bench=" + level + (opt("q", "") ? "&q=" + opt("q", "") : "") }, sid);
  for (let i = 0; i < 300; i++) { await sleep(100); if (await ev("!!window.__H && !!window.__G && !!window.__LEVELS__ && !!window.__start").catch(() => false)) break; }
  await sleep(800);
  await ev(`window.__start(${level})`);
  for (let i = 0; i < 100; i++) { await sleep(100); if (await ev("window.__playing()")) break; }
}

if (GOV) {
  // The governor, un-pinned (a tool's load pins it), watched for SECS seconds of real time.
  console.log(`chainring — the quality governor, real time, CPU x${CPU}${argv.includes("--soft") ? ", software raster" : ""}`);
  for (const level of LEVELS) {
    await load(level);
    await client.send("Emulation.setCPUThrottlingRate", { rate: CPU }, sid);
    await ev("window.__G.unpin(); window.__H.Enter.skip && 0");
    const run = ev(`window.__hits(${SECS})`, true);
    for (let i = 0; i < SECS; i++) {
      await sleep(1000);
      console.log(`  level ${level}  t+${String(i + 1).padStart(2)}s  ` + await ev(`window.__G.gov() + "  canvas " + window.__H.ctx.canvas.width + "x" + window.__H.ctx.canvas.height + (window.__G.held() ? "  held" : "")`));
    }
    await run;
  }
} else if (!HITS) {
  console.log(`chainring — cost of a frame by layer, software raster, ${VW}x${VH} @DPR${DPR}`);
  console.log(`${SECS} s of play by the pilot, then ${N} draws per layer (ms per draw, flush included)\n`);
  console.log("level biome      canvas    rings combo    frame   ground    rings  counter     ball       fx   floats");
  for (const level of LEVELS) {
    await load(level);
    const r = await ev(`window.__layers(${SECS}, ${N})`);
    if (opt("shot", "")) {
      await ev("window.__H.Pop.text(700, 500, '+1280', { color: '#69db7c', size: 22, life: 9, tier: 1 }); window.__H.Pop.tick(2); window.__H.frameRender()");
      const shot = await client.send("Page.captureScreenshot", { format: "png" }, sid);
      fs.mkdirSync(opt("shot", ""), { recursive: true });
      fs.writeFileSync(path.join(opt("shot", ""), "chainring-" + level + "-q" + (opt("q", "") || "2") + ".png"), Buffer.from(shot.data, "base64"));
    }
    console.log(String(level).padStart(5) + " " + r.bio.padEnd(8) + r.canvas.padStart(10) + String(r.nrings).padStart(8) +
      String(r.combo).padStart(6) + f2(r.frame) + f2(r.ground) + f2(r.rings) + f2(r.counter) + f2(r.ball) + f2(r.fx) + f2(r.floats));
  }
} else {
  console.log(`chainring — the tap and the frame on the main thread, real time, CPU x${CPU}, ${VW}x${VH} @DPR${DPR}`);
  if (OFF.length) console.log("off: " + OFF.join(", "));
  console.log(`${SECS} s per level; ms. style/layout are the main thread's totals per second of play\n`);
  console.log("level biome    taps   tap mean  tap p95  tap max   update   render  frame p95  worst  style/s layout/s script/s");
  for (const level of LEVELS) {
    await load(level);
    await client.send("Emulation.setCPUThrottlingRate", { rate: CPU }, sid);
    const m0 = await metrics();
    if (argv.includes("--trace")) await traceStart(client);
    const r = await ev(`window.__hits(${SECS})`, true);
    const m1 = await metrics();
    const tr = argv.includes("--trace") ? await traceStop(client) : null;
    const per = (k) => ((m1[k] - m0[k]) * 1000 / SECS);
    console.log(String(level).padStart(5) + " " + r.bio.padEnd(8) + String(r.taps.n).padStart(5) + f2(r.taps.mean) + f2(r.taps.p95) + f2(r.taps.max) +
      f2(r.update.mean) + f2(r.render.mean) + f2(r.frame.p95).padStart(10) + f2(r.frame.max) +
      f2(per("RecalcStyleDuration")) + f2(per("LayoutDuration")) + f2(per("ScriptDuration")));
    if (argv.includes("--muts")) console.log(Object.entries(r.muts).sort((a, b) => b[1] - a[1]).slice(0, 14).map((e) => "      " + String(e[1]).padStart(6) + "  " + e[0]).join("\n"));
    if (tr) for (const e of tr.slice(0, 28)) console.log("      " + e.name.padEnd(34) + (e.ms / SECS).toFixed(1).padStart(8) + " ms/s" + String(e.n).padStart(7) + " x" + e.worst.toFixed(1).padStart(8) + " worst");
  }
}
client.close();
chrome.child.kill("SIGKILL");
process.exit(0);
