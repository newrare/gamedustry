#!/usr/bin/env node
/* Cut a painted sheet of button icons into one WebP an icon, for
 * lab/mobile-button.html.
 *
 *   lab/mobile-button/sheet-<style>.png      sixteen icons, four rows of four
 *      │  node lab/mobile-button/cut-icons.mjs [style…]
 *      ▼
 *   lab/mobile-button/icon-<style>-<name>.webp   192 x 192, the icon centred
 *
 * A sheet is read by its GRID, not by its shapes: a pause is two bars, a menu
 * three, a loudspeaker has its waves standing off it, so "one component, one
 * icon" would take them apart. Every blob of the alpha goes to the cell its
 * centre stands in, and an icon is everything its cell holds — which also
 * lets an icon lean a few pixels into its neighbour's cell without being cut.
 *
 * NAMES is the order the sheet was asked for (see the prompt beside the
 * sheet, sheet-<style>.prompt.txt); the page's own `ART` list is the same
 * sixteen names.
 *
 * Needs a headless Chrome, like every tool that reads pixels here.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reap, reportSweep, sweep } from "../../tools/lab/chrome.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const NAMES = ["play", "pause", "replay", "arrow", "house", "map", "menu", "settings", "help", "book", "sound", "mute", "bag", "x", "check", "lock"];
const COLS = 4, ROWS = 4, SIZE = 192, PAD = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cutJs = (b64) => "(async () => {" +
  'const img = new Image(); img.src = "data:image/png;base64,' + b64 + '"; await img.decode();' +
  "const W = img.width, H = img.height, COLS = " + COLS + ", ROWS = " + ROWS + ", S = " + SIZE + ", PAD = " + PAD + ";" +
  'const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);' +
  "const px = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); let solid = 0;" +
  "for (let i = 0; i < W * H; i++) if (px[i * 4 + 3] > 24) { m[i] = 1; solid++; }" +
  'if (solid > W * H * 0.9) throw new Error("the sheet has no transparency: " + Math.round(solid * 100 / (W * H)) + "% of it is opaque");' +
  /* blobs of the alpha, each sent to the cell its centre stands in */
  "const lab = new Int32Array(W * H), cells = Array.from({ length: COLS * ROWS }, () => ({ ids: [], x0: W, y0: H, x1: 0, y1: 0, a: 0 })); let n = 0;" +
  "for (let i = 0; i < W * H; i++) { if (!m[i] || lab[i]) continue; n++; const st = [i]; lab[i] = n; let a = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;" +
  "  while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;" +
  "    if (x > 0 && m[k - 1] && !lab[k - 1]) { lab[k - 1] = n; st.push(k - 1); } if (x < W - 1 && m[k + 1] && !lab[k + 1]) { lab[k + 1] = n; st.push(k + 1); }" +
  "    if (y > 0 && m[k - W] && !lab[k - W]) { lab[k - W] = n; st.push(k - W); } if (y < H - 1 && m[k + W] && !lab[k + W]) { lab[k + W] = n; st.push(k + W); } }" +
  "  if (a < 24) continue;" + /* a stray speck is nobody's */
  "  const col = Math.min(COLS - 1, Math.floor((x0 + x1) / 2 / (W / COLS))), row = Math.min(ROWS - 1, Math.floor((y0 + y1) / 2 / (H / ROWS))), q = cells[row * COLS + col];" +
  "  q.ids.push(n); q.a += a; if (x0 < q.x0) q.x0 = x0; if (x1 > q.x1) q.x1 = x1; if (y0 < q.y0) q.y0 = y0; if (y1 > q.y1) q.y1 = y1; }" +
  "const out = [];" +
  "for (const q of cells) { if (!q.ids.length) { out.push(null); continue; }" +
  "  const own = new Set(q.ids), w = q.x1 - q.x0 + 1, h = q.y1 - q.y0 + 1, d = g.getImageData(q.x0, q.y0, w, h);" +
  "  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!own.has(lab[(q.y0 + y) * W + q.x0 + x])) d.data[(y * w + x) * 4 + 3] = 0;" +
  '  const t = document.createElement("canvas"); t.width = w; t.height = h; t.getContext("2d").putImageData(d, 0, 0);' +
  "  const k = (S - 2 * PAD) / Math.max(w, h), ow = Math.round(w * k), oh = Math.round(h * k);" +
  '  const o = document.createElement("canvas"); o.width = S; o.height = S; const og = o.getContext("2d"); og.imageSmoothingEnabled = true; og.imageSmoothingQuality = "high";' +
  "  og.drawImage(t, Math.round((S - ow) / 2), Math.round((S - oh) / 2), ow, oh);" +
  '  const uri = o.toDataURL("image/webp", 0.92); if (uri.indexOf("data:image/webp") !== 0) throw new Error("this Chrome did not encode WebP");' +
  "  out.push({ uri, w, h, parts: q.ids.length }); }" +
  "return { W, H, blobs: n, out }; })()";

async function launchChrome(profileDir) {
  const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profileDir, "--disable-gpu",
    "--mute-audio", "--no-first-run", "--force-device-scale-factor=1", "about:blank"], { stdio: "ignore" });
  const portFile = path.join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) { const txt = fs.readFileSync(portFile, "utf8").split("\n"); if (txt[0]) return { child, port: parseInt(txt[0], 10) }; }
    await sleep(100);
  }
  child.kill("SIGKILL");
  throw new Error("Chrome did not open a debugging port — is it installed at " + CHROME + "?");
}
async function cdp(port) {
  const info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1; const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result); }
  };
  const send = (method, params, sessionId) => { const id = nextId++; ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); return new Promise((res, rej) => pending.set(id, { res, rej })); };
  return { send, close: () => ws.close() };
}

async function main() {
  const asked = process.argv.slice(2);
  const styles = (asked.length ? asked : fs.readdirSync(HERE).map((f) => (/^sheet-(.+)\.png$/.exec(f) || [])[1]).filter(Boolean));
  if (!styles.length) { console.log("No sheet-<style>.png in " + HERE); return; }
  reportSweep(sweep("cut-button-icons-"));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "cut-button-icons-"));
  const chrome = await launchChrome(profileDir);
  const kill = reap(chrome.child, { label: "cut-button-icons", deadlineMs: 3 * 60 * 1000 });
  let client, bad = 0;
  try {
    client = await cdp(chrome.port);
    const t = await client.send("Target.createTarget", { url: "about:blank" });
    const a = await client.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
    await client.send("Runtime.enable", {}, a.sessionId);
    for (const style of styles) {
      const sheet = path.join(HERE, "sheet-" + style + ".png");
      if (!fs.existsSync(sheet)) { console.error(style + ": no " + sheet); bad++; continue; }
      const r = await client.send("Runtime.evaluate", { expression: cutJs(fs.readFileSync(sheet).toString("base64")), returnByValue: true, awaitPromise: true }, a.sessionId);
      if (r.exceptionDetails) { console.error(style + ": " + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); bad++; continue; }
      const v = r.result.value;
      console.log(style + "  " + v.W + "x" + v.H + ", " + v.blobs + " blobs");
      v.out.forEach((o, k) => {
        if (!o) { console.error("  " + NAMES[k] + ": its cell is empty"); bad++; return; }
        const file = path.join(HERE, "icon-" + style + "-" + NAMES[k] + ".webp");
        const buf = Buffer.from(o.uri.slice(o.uri.indexOf(",") + 1), "base64");
        fs.writeFileSync(file, buf);
        console.log("  " + NAMES[k].padEnd(9) + o.w + "x" + o.h + "  " + o.parts + (o.parts > 1 ? " parts  " : " part   ") + Math.round(buf.length / 1024) + " kB");
      });
    }
  } finally {
    if (client) client.close();
    kill();
    try { fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch (e) { console.error("(left " + profileDir + " behind: " + e.code + ")"); }
  }
  if (bad) process.exit(1);
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
