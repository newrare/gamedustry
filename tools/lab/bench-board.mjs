#!/usr/bin/env node
/*
  bench-board — what a fast scroll of the level board costs (packages/front-casual/board.*).

  The board is the one screen of the shell that is several screens tall: the
  finger throws it, and every frame brings pictures that were never drawn yet.
  This opens a game's own web build on a phone's viewport (touch, dpr 2.625),
  seeds a save in the middle of the climb, throws the board up and down with a
  real touch gesture and reads the browser's trace:

    main     main thread ms per second of scroll (style, layout, paint, layers,
             script), under a CPU throttle (--cpu=6)
    raster   ms spent turning the board into pixels, in software: no GPU of a
             desk says what a phone's does, so the RATIOS are what transfers
    layers   how many layers the page is cut into, and their area in screens

  USAGE
    node tools/lab/bench-board.mjs                          # radiam, as it ships
    node tools/lab/bench-board.mjs triverse --stars=0       # a new player: the clouds at their thickest
    node tools/lab/bench-board.mjs --variants               # one suspect off at a time
    node tools/lab/bench-board.mjs --variants --only=fog,sky
    node tools/lab/bench-board.mjs --try='no sky|.czm-sky{display:none}'   # as many as wanted
    node tools/lab/bench-board.mjs --css='.czm-isle{filter:none!important}'
    node tools/lab/bench-board.mjs --shot=/tmp/board.png --at=0,0.5,1 --shots-only    # what it looks like at rest
*/
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { reap, sweep, reportSweep } from "./chrome.mjs";

const ROOT = path.resolve(new URL("../..", import.meta.url).pathname);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith("--" + k + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const GAME = argv.find((a) => !a.startsWith("--")) || "radiam";
const CPU = +opt("cpu", 6), UPTO = +opt("stars", 20), SHOT = opt("shot", ""), GPU = argv.includes("--gpu");
const VW = 412, VH = 915, DPR = 2.625;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NONE = "{animation:none!important}";
let VARIANTS = [["as it ships", opt("css", "")]];
if (argv.includes("--variants")) VARIANTS = VARIANTS.concat([
  ["no islet shadow", ".czm-isle{filter:none!important}"],
  ["no tile filters", ".czm-nd,.czm-nd *{filter:none!important}"],
  ["no fog", ".czm-fogl{display:none!important}"],
  ["no drifting layers", ".czm-drift{display:none!important}"],
  ["no idle animation", ".czm-fog,.czm-drift img,.czm-nd *,.czm-me" + NONE],
  ["no parallax", ".czm-sky,.czm-back,.czm-front{animation:none!important;will-change:auto!important}"],
  ["no portal swirl", ".czm-vx{display:none!important}"],
  ["no sky", ".czm-sky{display:none!important}"],
  ["no back opacity", ".czm-back,.czm-back img{opacity:1!important;filter:none!important}"],
  ["all of them", ".czm-isle,.czm-nd,.czm-nd *{filter:none!important}.czm-fogl,.czm-drift{display:none!important}.czm-nd *,.czm-me,.czm-sky" + NONE]
]);

argv.filter((a) => a.startsWith("--try=")).forEach((a) => { const t = a.slice(6), i = t.indexOf("|"); VARIANTS.push([t.slice(0, i), t.slice(i + 1)]); });

execFileSync("node", ["tools/build/build.mjs", "--game=" + GAME, "--target=web"], { cwd: ROOT, stdio: "ignore" });
const DIR = path.join(ROOT, "dist/web");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp",
  ".png": "image/png", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const srv = createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split("?")[0]));
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));

reportSweep(sweep("bench-board-"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bench-board-"));
const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + tmp, "--mute-audio", "--no-first-run",
  "--hide-scrollbars", "--window-size=" + VW + "," + VH].concat(GPU ? [] : ["--disable-gpu"], "about:blank"), { stdio: "ignore" });
reap(child, { label: "bench-board", deadlineMs: 240000 });
const portFile = path.join(tmp, "DevToolsActivePort");
while (!fs.existsSync(portFile) || !fs.readFileSync(portFile, "utf8").split("\n")[0]) await sleep(100);
const info = await (await fetch("http://127.0.0.1:" + fs.readFileSync(portFile, "utf8").split("\n")[0] + "/json/version")).json();
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0, events = [], onDone = null, layers = {};
const wait = new Map();
ws.onmessage = (m) => {
  m = JSON.parse(m.data);
  if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p[1](new Error(m.error.message)) : p[0](m.result); }
  else if (m.method === "Tracing.dataCollected") events = events.concat(m.params.value);
  else if (m.method === "Tracing.tracingComplete") onDone();
  else if (m.method === "LayerTree.layerTreeDidChange" && m.params.layers) layers[m.sessionId] = m.params.layers;
};
const send = (method, params, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); });

async function page(source) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, s);
  await send("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: DPR, mobile: true }, s);
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }, s);
  if (source) await send("Page.addScriptToEvaluateOnNewDocument", { source }, s);
  await send("Page.navigate", { url: "http://127.0.0.1:" + srv.address().port + "/" + GAME + "/index.html?first=0" }, s);
  const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }, s);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (let i = 0; i < 80 && !(await ev("!!(window.__LEVELS__&&window.__VIEW__&&document.querySelector('#cz-home,.cz-view'))").catch(() => 0)); i++) await sleep(150);
  return { targetId, s, ev };
}

/* THE SAVE, PLAYED ONCE: the first time a board shows what was earned it tells
   it, level by level, secret by secret. That is watched here at thirty times
   the speed, so what is measured afterwards is a board at rest. */
async function seed() {
  const { targetId, ev } = await page(`try{var l={};for(var i=1;i<=${UPTO};i++)l[i]={s:i%3?3:2,b:9999,p:1,r:9999};
    localStorage.clear();localStorage.setItem("prog:${GAME}",JSON.stringify({v:1,l:l,h:1,lp:${UPTO || 1}}))}catch(e){}
    (function(){var st=window.setTimeout,ra=window.requestAnimationFrame,an=Element.prototype.animate,X=30;
      window.setTimeout=function(f,d){return st(f,(d||0)/X)};window.requestAnimationFrame=function(f){return ra(function(t){f(t*X)})};
      Element.prototype.animate=function(k,o){if(typeof o==="number")o/=X;else if(o){o=Object.assign({},o);if(o.duration)o.duration/=X;if(o.delay)o.delay/=X}return an.call(this,k,o)}})()`);
  await sleep(300); await ev("__LEVELS__.open()");
  let was = "", same = 0;
  for (let i = 0; i < 150 && same < 8; i++) { await sleep(200);
    const now = await ev(`localStorage.getItem("prog:${GAME}")+!!document.querySelector(".czm-veil.czm-on")`); same = now === was ? same + 1 : 0; was = now; }
  await send("Target.closeTarget", { targetId });
}

async function measure(name, css) {
  const { targetId, s, ev } = await page("");
  await sleep(500);
  await ev(`(function(){var st=document.createElement("style");st.textContent=${JSON.stringify(css)};document.head.appendChild(st);__LEVELS__.open()})()`);
  await sleep(1800);
  const H = await ev(`(function(){var c=document.querySelector(".czm-scroll");c.scrollTop=c.scrollHeight;return c.scrollHeight-c.clientHeight})()`);
  await sleep(700);
  if (SHOT) for (const at of opt("at", "1").split(",")) {   // --at=0,0.5,1: how far down the climb
    await ev(`(function(){var c=document.querySelector(".czm-scroll");c.scrollTop=${+at}*(c.scrollHeight-c.clientHeight)})()`); await sleep(900);
    const shot = await send("Page.captureScreenshot", { format: "png" }, s);
    fs.writeFileSync(SHOT.replace(/\.png$/, "") + (VARIANTS.length > 1 ? "-" + name.replace(/\W+/g, "-") : "") + (opt("at", "") ? "-" + at : "") + ".png", Buffer.from(shot.data, "base64"));
  }
  if (opt("eval", "")) { console.log(JSON.stringify(await ev(opt("eval", "")), null, 1)); await send("Target.closeTarget", { targetId }); return; }   // --eval='<expression>': ask the open board something
  if (argv.includes("--shots-only")) { await send("Target.closeTarget", { targetId }); return; }
  await send("LayerTree.enable", {}, s); await sleep(300);
  const ls = (layers[s] || []).filter((l) => l.drawsContent);
  const area = ls.reduce((a, l) => a + l.width * l.height, 0);
  if (argv.includes("--why")) {
    const by = {};
    await send("DOM.enable", {}, s); await send("DOM.getDocument", { depth: 0 }, s);
    for (const l of ls) {
      const r = await send("LayerTree.compositingReasons", { layerId: l.layerId }, s).catch(() => ({}));
      let who = "?";
      if (l.backendNodeId) { const d = await send("DOM.describeNode", { backendNodeId: l.backendNodeId }, s).catch(() => null); if (d) { const a = d.node.attributes || [], c = a.indexOf("class"), i = a.indexOf("id"); who = d.node.nodeName.toLowerCase() + (i >= 0 ? "#" + a[i + 1] : "") + (c >= 0 ? "." + a[c + 1].split(" ").join(".") : ""); } }
      const key = who + "  <" + (r.compositingReasonIds || []).join(",") + ">";
      by[key] = by[key] || [0, 0]; by[key][0]++; by[key][1] += l.width * l.height / (720 * 1599);
    }
    Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 60).forEach(([k, v]) => console.log("     ", String(v[0]).padStart(3), v[1].toFixed(2).padStart(6) + " screens ", k));
  }
  await send("LayerTree.disable", {}, s);
  await send("Emulation.setCPUThrottlingRate", { rate: CPU }, s);
  events = [];
  await send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline", "cc", "gpu", "viz", "benchmark", "disabled-by-default-devtools.timeline", "blink.user_timing", "toplevel"].concat(argv.includes("--why") ? ["disabled-by-default-devtools.timeline.invalidationTracking"] : []) } });
  const t0 = Date.now();
  // --glide: the camera's own move (a scrollTop a frame) in place of a finger
  if (argv.includes("--glide")) await ev(`(function(){var c=document.querySelector(".czm-scroll"),a=c.scrollTop,t0=0;return new Promise(function(ok){requestAnimationFrame(function f(t){t0=t0||t;var k=(t-t0)/3000;
    c.scrollTop=a*Math.abs(1-2*k);k<1?requestAnimationFrame(f):ok()})})})()`);
  else { const k = VW / 720, dist = Math.min(H * k, 3400);
  for (const dir of [1, -1, 1, -1]) await send("Input.synthesizeScrollGesture", { x: VW / 2, y: VH / 2, yDistance: dir * dist, speed: 5200, gestureSourceType: "touch", preventFling: true }, s); }
  const secs = (Date.now() - t0) / 1000;
  await new Promise((r) => { onDone = r; send("Tracing.end"); });
  await send("Target.closeTarget", { targetId });
  // the page's own process and its threads
  const names = {}; events.forEach((e) => { if (e.name === "thread_name") names[e.pid + ":" + e.tid] = e.args.name; });
  const pid = {}; events.forEach((e) => { if (e.name === "UpdateLayoutTree" || e.name === "Commit") pid[e.pid] = (pid[e.pid] || 0) + 1; });
  const proc = +Object.keys(pid).sort((a, b) => pid[b] - pid[a])[0];
  const sum = (f) => events.reduce((a, e) => a + (e.ph === "X" && f(e) ? (e.dur || 0) : 0), 0) / 1000;
  const on = (e, n) => e.pid === proc && names[e.pid + ":" + e.tid] === n;
  const M = {};
  ["UpdateLayoutTree", "Layout", "PrePaint", "Paint", "Layerize", "Commit", "FunctionCall", "FireAnimationFrame", "IntersectionObserverController::computeIntersections"].forEach((n) => { M[n] = sum((e) => on(e, "CrRendererMain") && e.name === n); });
  const main = sum((e) => on(e, "CrRendererMain") && e.name === "ThreadControllerImpl::RunTask");
  const raster = sum((e) => e.name === "RasterTask"), decode = sum((e) => /^(ImageDecodeTask|Decode Image|Decode LazyPixelRef)$/.test(e.name));
  const gpu = sum((e) => e.name === "GPUTask");
  const n = events.filter((e) => e.name === "RasterTask" && e.ph === "X").length;
  const frames = events.filter((e) => e.name === "Display::DrawAndSwap" && e.ph === "X").map((e) => e.ts).sort((a, b) => a - b);
  const gaps = frames.slice(1).map((t, i) => (t - frames[i]) / 1000).sort((a, b) => a - b);
  // the main thread's own frames: one longer than 16.7 ms is a frame the board misses
  const mf = events.filter((e) => on(e, "CrRendererMain") && e.name === "ProxyMain::BeginMainFrame" && e.ph === "X").map((e) => e.dur / 1000).sort((a, b) => a - b);
  const p = (q) => (gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * q))] : 0);
  // surfaces drawn apart then laid on the frame (a filter, a mask, an opacity over
  // several layers): what a phone's GPU pays most for, on every frame
  const passes = events.filter((e) => e.name === "DirectRenderer::DrawRenderPass" && e.ph === "X").length / (frames.length || 1);
  const quads = events.filter((e) => /DoDrawQuad$/.test(e.name) && e.ph === "X").length / (frames.length || 1);
  const per = (x) => (x / secs).toFixed(0).padStart(5);
  console.log(name.padEnd(20), "main", per(main), " raster", per(raster), "(" + String(n).padStart(4) + " tiles)", " decode", per(decode), GPU ? " gpu" + per(gpu) : "",
    " layers", String(ls.length).padStart(4), (area / (720 * 1599)).toFixed(0).padStart(4) + " screens", " passes", passes.toFixed(1).padStart(4), " quads", quads.toFixed(0).padStart(3), " fps", (frames.length / secs).toFixed(0).padStart(3), " p95 gap", p(0.95).toFixed(0).padStart(4), "ms  worst", p(1).toFixed(0), "ms", " main frame p50", (mf[mf.length >> 1] || 0).toFixed(1), "p95", (mf[Math.floor(mf.length * 0.95)] || 0).toFixed(1), "x" + mf.length);
  if (argv.includes("--names")) { const c = {}; events.forEach((e) => { const k = names[e.pid + ":" + e.tid] + " " + e.name + " " + e.ph; c[k] = c[k] || [0, 0]; c[k][0]++; c[k][1] += (e.dur || 0) / 1000; });
    Object.entries(c).sort((a, b) => b[1][1] - a[1][1]).slice(0, 45).concat(Object.entries(c).filter(([k]) => /Frame|Present|Swap|Draw/.test(k)).slice(0, 60)).forEach(([k, v]) => console.log("      ", k, v[0], v[1].toFixed(0) + "ms")); }
  if (argv.includes("--why")) { const c = {}; events.forEach((e) => { if (!/InvalidationTracking|^Scheduled/.test(e.name)) return; const d = (e.args || {}).data || {}; const k = e.name + " " + (d.nodeName || "") + " " + (d.reason || d.extraData || ""); c[k] = (c[k] || 0) + 1; });
    Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => console.log("     ", v, k.slice(0, 170)));
    const t = {}; events.forEach((e) => { if (e.name === "EventDispatch") { const k = e.args.data.type; t[k] = (t[k] || 0) + 1; } }); console.log("      events", JSON.stringify(t)); }
  if (argv.includes("--detail")) console.log("   ", Object.entries(M).map(([a, b]) => a + " " + per(b).trim()).join("  "), " scroll", Math.round(H), "px", secs.toFixed(1) + "s");
}

console.log(`${GAME}, ${UPTO} levels cleared, ${VW}x${VH} @${DPR}, CPU x${CPU}, ${GPU ? "GPU" : "software"} raster — ms per second of scroll`);
await seed();
const ONLY = opt("only", "").split(",").filter(Boolean);
for (const [n, css] of VARIANTS) if (!ONLY.length || ONLY.some((o) => n.includes(o))) await measure(n, css);
child.kill("SIGKILL"); srv.close(); process.exit(0);
