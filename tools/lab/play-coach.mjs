#!/usr/bin/env node
/* Play a game's COACH (`Game.coach()`, packages/shell/shell.js Coach) from a
 * first launch: an empty storage, the round the web shell opens on its own,
 * and a bot that waits for the hand and does exactly the gesture it shows —
 * a tap, a hold, a drag along its dotted line, a swipe. Every step is shot as
 * the player sees it, then once more after the gesture, and logged with the
 * time the round ran before it came. It fails when the lesson does not reach
 * its end, and prints every exception the page raised.
 *
 *   node tools/lab/play-coach.mjs radiam gearball      # builds, then plays
 *   node tools/lab/play-coach.mjs radiam --desk        # a window with a mouse
 *   node tools/lab/play-coach.mjs radiam --no-build    # what dist/web holds
 *   node tools/lab/play-coach.mjs radiam --max 60      # give up after 60 s (40 by default)
 *   node tools/lab/play-coach.mjs radiam --lang fr --after 3000
 *                                                      # one more shot, 3 s past the end
 *
 * Several games are quicker as one build, then one `--no-build` run each side
 * by side (every run has its own browser and its own server).
 *
 * Frames land in dist/lab/coach/<slug>/.
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { reap, sweep, reportSweep } from "./chrome.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const WEB = path.join(ROOT, "dist/web");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf("--" + name); return i < 0 ? def : argv[i + 1]; };
const DESK = argv.includes("--desk");
const MAX = +opt("max", 40), LANG = opt("lang", "en"), AFTER = +opt("after", 900);
const VALUED = ["--max", "--lang", "--after"];
const games = argv.filter((a, i) => !a.startsWith("--") && !VALUED.includes(argv[i - 1]));
const VW = DESK ? 1280 : 390, VH = 844, DPR = DESK ? 1 : 2;
if (!games.length) { console.error("which game? node tools/lab/play-coach.mjs <slug> [...]"); process.exit(2); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".png": "image/png", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".json": "application/json", ".jpg": "image/jpeg" };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p = path.join(WEB, decodeURIComponent(req.url.split("?")[0]));
      if (p.startsWith(WEB) && fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
      if (!p.startsWith(WEB) || !fs.existsSync(p)) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

async function launch(profileDir) {
  const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profileDir,
    "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--no-first-run",
    "--window-size=" + VW + "," + VH, "about:blank"], { stdio: "ignore" });
  reap(child, { label: "play-coach", deadlineMs: 15 * 60 * 1000 });
  const portFile = path.join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) { const t = fs.readFileSync(portFile, "utf8").split("\n"); if (t[0]) return { child, port: parseInt(t[0], 10) }; }
    await sleep(100);
  }
  throw new Error("Chrome did not open a debugging port");
}

async function cdp(port) {
  const info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1; const pending = new Map(); const heard = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
    } else heard.forEach((fn) => fn(msg));
  };
  return {
    on: (fn) => heard.push(fn),
    send: (method, params, sessionId) => {
      const id = nextId++;
      ws.send(JSON.stringify({ id, method, params: params || {}, sessionId }));
      return new Promise((res, rej) => pending.set(id, { res, rej }));
    },
    close: () => ws.close()
  };
}

/* What the hand is asking for, read off its own layer: page pixels. */
const READ = `(function () {
  var W = window.__WEB__; if (!W) return null;
  var c = document.getElementById("coach"), o = { active: W.Coach.active(), step: W.Coach.step(), on: false, state: W.state() };
  if (!c || !c.classList.contains("on")) return o;
  var at = c.querySelector(".coach-at"), m = /translate\\((-?[\\d.]+)px, ?(-?[\\d.]+)px\\)/.exec(at.style.transform);
  if (!m) return o;
  var f = document.getElementById("frame").getBoundingClientRect(), k = f.width / W.view.w;
  function P(x, y) { return { x: f.left + x * k, y: f.top + y * k }; }
  var x = +m[1], y = +m[2], dx = parseFloat(at.style.getPropertyValue("--dx")) || 0, dy = parseFloat(at.style.getPropertyValue("--dy")) || 0;
  o.on = true; o.g = c.getAttribute("data-g"); o.d = [x, y, x + dx, y + dy];
  o.a = P(x, y); o.b = P(x + dx, y + dy);
  if (c.classList.contains("curved")) o.way = c.querySelector("polyline").getAttribute("points").split(" ")
    .map(function (s) { s = s.split(","); return P(+s[0], +s[1]); });
  return o;
})()`;

// The way out of a card, or its first choice when it has none.
const CLOSE = `(function () {
  var q = ["#frame .mt-card .mt-x", "#gd-card .btn", "#gb-pick button, #gb-pick .gb-card"];
  for (var i = 0; i < q.length; i++) {
    var b = Array.prototype.filter.call(document.querySelectorAll(q[i]), function (n) { return n.offsetParent && !n.disabled; });
    b = b[Math.floor(Math.random() * b.length)];
    if (b) { b.click(); return q[i]; }
  }
  return "";
})()`;

async function play(client, slug, base) {
  const out = path.join(ROOT, "dist/lab/coach", slug);
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (f.endsWith(".png")) fs.unlinkSync(path.join(out, f));
  const { browserContextId } = await client.send("Target.createBrowserContext");
  const { targetId } = await client.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId: sid } = await client.send("Target.attachToTarget", { targetId, flatten: true });
  const errors = [];
  client.on((m) => {
    if (m.sessionId !== sid || m.method !== "Runtime.exceptionThrown") return;
    const d = m.params.exceptionDetails;
    errors.push((d.exception && d.exception.description) || d.text);
  });
  await client.send("Page.enable", {}, sid);
  await client.send("Runtime.enable", {}, sid);
  await client.send("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: DPR, mobile: !DESK }, sid);
  if (!DESK) await client.send("Emulation.setTouchEmulationEnabled", { enabled: true }, sid);
  await client.send("Page.navigate", { url: base + "/" + slug + "/?lang=" + LANG }, sid);
  const read = async (js) => (await client.send("Runtime.evaluate", { expression: js, returnByValue: true }, sid)).result.value;
  const shot = async (name) => {
    const { data } = await client.send("Page.captureScreenshot", { format: "png" }, sid);
    fs.writeFileSync(path.join(out, name + ".png"), Buffer.from(data, "base64"));
  };
  const point = async (type, p) => DESK
    ? client.send("Input.dispatchMouseEvent", { type: { down: "mousePressed", move: "mouseMoved", up: "mouseReleased" }[type],
        x: p.x, y: p.y, button: "left", buttons: type === "up" ? 0 : 1, clickCount: 1 }, sid)
    : client.send("Input.dispatchTouchEvent", { type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[type],
        touchPoints: type === "up" ? [] : [{ x: p.x, y: p.y }] }, sid);
  const act = async (s) => {
    if (s.g === "tap") { await point("down", s.a); await sleep(60); await point("up", s.a); return; }
    if (s.g === "hold") { await point("down", s.a); await sleep(900); await point("up", s.a); return; }
    const way = s.way || Array.from({ length: 16 }, (_, i) => ({ x: s.a.x + (s.b.x - s.a.x) * i / 15, y: s.a.y + (s.b.y - s.a.y) * i / 15 }));
    await point("down", way[0]);
    for (const p of way) { await point("move", p); await sleep(s.g === "swipe" ? 8 : 40); }
    await sleep(s.g === "swipe" ? 0 : 120);
    await point("up", way[way.length - 1]);
  };

  let tick = false, started = 0, n = 0, last = -1, tries = 0, ended = false, idle = Date.now(), acting = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < (MAX + 15) * 1000) {
    const s = await read(READ);
    if (s && s.active && s.state === "playing" && !started) { started = idle = Date.now(); console.log("\n" + slug + (DESK ? " (desk)" : "")); }
    if (started && (!s || !s.active)) { ended = true; break; }
    if (s && s.on) {
      if (s.step !== last) { tries = 0; last = s.step; } else tries++;
      if (s.g === "look") {
        if (!tries) { await sleep(250); await shot(String(++n).padStart(2, "0") + "-step" + s.step + "-look");
          console.log("  step " + s.step + "  look   at " + s.d.slice(0, 2).join(",") + "   " + ((Date.now() - idle) / 1000).toFixed(1) + " s after the last gesture"); }
        await sleep(120); continue;
      }
      if (tries > 14) { console.log("  step " + s.step + " asks again and again"); break; }
      console.log("  step " + s.step + "  " + s.g.padEnd(6) + " " + s.d.join(",") + "   " + ((Date.now() - idle) / 1000).toFixed(1) + " s after the last gesture" + (tries ? "   (again, " + tries + ")" : ""));
      await sleep(s.g === "drag" ? 1050 : 700);
      await shot(String(++n).padStart(2, "0") + "-step" + s.step + "-" + s.g);
      const now = await read(READ);                       // a moving target is hit where it is
      if (!now || !now.on || now.step !== s.step) continue;
      await act(now);
      idle = Date.now();
      await sleep(260);
      await shot(String(n).padStart(2, "0") + "-step" + s.step + "-then");
      continue;
    }
    /* A card the lesson had the player open (a yokai's, a hero's) or a round
       dealt: put away as a player would, or the next step never comes. */
    if (started && Date.now() - idle > 1800 && (tick = !tick)) await read(CLOSE);
    if (started && Date.now() - started > MAX * 1000) break;
    await sleep(60);
  }
  if (ended) await sleep(AFTER);
  await shot("99-" + (ended ? "end" : "stuck"));
  const s = await read(READ);
  console.log(ended ? "  ok, the lesson ended (" + ((Date.now() - started) / 1000).toFixed(1) + " s, state " + (s && s.state) + ")"
    : "  FAIL: " + (started ? "stuck on step " + (s && s.step) + " (state " + (s && s.state) + ")" : "the coach never started"));
  errors.forEach((e) => console.log("  THREW " + e.split("\n").slice(0, 3).join(" | ")));
  await client.send("Target.disposeBrowserContext", { browserContextId });
  return ended && !errors.length;
}

if (!argv.includes("--no-build")) {
  for (const g of games) execFileSync("node", [path.join(ROOT, "tools/build/build.mjs"), "--target=web", "--game=" + g], { stdio: ["ignore", "ignore", "inherit"] });
}
reportSweep(sweep("play-coach-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "play-coach-"));
const srv = await serve();
const { child, port } = await launch(profile);
const client = await cdp(port);
let bad = 0;
for (const g of games) if (!(await play(client, g, "http://127.0.0.1:" + srv.address().port))) bad++;
client.close(); child.kill("SIGKILL"); srv.close();
await sleep(200);
fs.rmSync(profile, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
