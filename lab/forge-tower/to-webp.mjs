#!/usr/bin/env node
// ---------------------------------------------------------------------------
// to-webp.mjs — turn the PNGs of lab/forge-tower/<slug>/ into WebP
//
//   node lab/forge-tower/to-webp.mjs            every game's folder
//   node lab/forge-tower/to-webp.mjs vipera     one game
//
// cut-bricks.mjs and cut-plinth.mjs write PNG, because ffmpeg is what they
// have; a PNG of painted art is five times the WebP. This re-encodes every
// PNG of a folder in a headless Chrome (the repo's own way: encode-art.mjs),
// removes the PNG and points bricks.js, plinth.js and bg.js at the new files.
// ---------------------------------------------------------------------------
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reap, sweep, reportSweep } from "../../tools/lab/chrome.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const QUALITY = 0.9;
const only = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dirs = fs.readdirSync(HERE, { withFileTypes: true }).filter((d) => d.isDirectory() && (!only.length || only.includes(d.name))).map((d) => d.name);
const jobs = [];
for (const d of dirs) for (const f of fs.readdirSync(path.join(HERE, d))) if (f.endsWith(".png")) jobs.push(path.join(HERE, d, f));
if (!jobs.length) { console.log("no PNG to convert"); process.exit(0); }

reportSweep(sweep("forge-webp-"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "forge-webp-"));
const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + tmp, "--no-first-run", "about:blank"], { stdio: "ignore" });
reap(child, { label: "to-webp", deadlineMs: 10 * 60 * 1000 });
let port = 0;
for (let i = 0; i < 100 && !port; i++) {
  const f = path.join(tmp, "DevToolsActivePort");
  if (fs.existsSync(f)) port = parseInt(fs.readFileSync(f, "utf8"), 10) || 0;
  await sleep(100);
}
if (!port) throw new Error("Chrome did not open a debugging port");
const info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 1;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (!msg.id || !pending.has(msg.id)) return;
  const p = pending.get(msg.id); pending.delete(msg.id);
  if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
};
const send = (method, params, sessionId) => { const i = id++; ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId })); return new Promise((res, rej) => pending.set(i, { res, rej })); };
const t = await send("Target.createTarget", { url: "about:blank" });
const sid = (await send("Target.attachToTarget", { targetId: t.targetId, flatten: true })).sessionId;

let before = 0, after = 0;
for (const png of jobs) {
  const b64 = fs.readFileSync(png).toString("base64");
  const r = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression:
    `(async () => { const im = new Image(); im.src = "data:image/png;base64,${b64}"; await im.decode();
      const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext("2d").drawImage(im, 0, 0); return c.toDataURL("image/webp", ${QUALITY}).split(",")[1]; })()` }, sid);
  if (!r.result || !r.result.value) throw new Error("no WebP for " + png);
  const out = Buffer.from(r.result.value, "base64");
  fs.writeFileSync(png.replace(/\.png$/, ".webp"), out);
  before += fs.statSync(png).size; after += out.length;
  fs.unlinkSync(png);
}
for (const d of dirs) for (const f of ["bricks.js", "plinth.js", "bg.js", "forge.js"]) {
  const p = path.join(HERE, d, f);
  if (!fs.existsSync(p)) continue;
  let s = fs.readFileSync(p, "utf8").replace(/\.png"/g, '.webp"');
  if (f === "plinth.js" && !/"file"/.test(s)) s = s.replace('= {"w"', '= {"file":"plinth.webp","w"');
  fs.writeFileSync(p, s);
}
console.log(jobs.length + " files, " + (before / 1048576).toFixed(1) + " MB of PNG -> " + (after / 1048576).toFixed(1) + " MB of WebP");
ws.close(); child.kill("SIGKILL"); process.exit(0);
