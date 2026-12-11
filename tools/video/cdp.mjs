/*
  tools/video/cdp.mjs — one headless Chrome over the DevTools protocol, for the
  video tool's two stages (the shoot and the compose).

  Launched through tools/lab/chrome.mjs, like every headless Chrome of the
  repo: `sweep` adopts what a killed run left behind, `reap` binds the browser
  to this process. A page is one target, driven with `send` / `once` /
  `evaluate`.
*/

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { reap, sweep, reportSweep } from "../lab/chrome.mjs";

var CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
var PREFIX = "video-tool-";

export function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* A browser and one page of `w` x `h` CSS px at `dpr`. `mobile` emulates a
   phone (touch, no scrollbars), which is what a game is shot on. */
export async function openPage(opts) {
  reportSweep(sweep(PREFIX));
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), PREFIX));
  var profile = path.join(tmp, "profile");
  var child = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile,
    "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    "--allow-file-access-from-files", "--no-first-run",
    "--window-size=" + opts.w + "," + opts.h, "about:blank"
  ], { stdio: "ignore" });
  var kill = reap(child, { label: opts.label || "video", deadlineMs: 90 * 60 * 1000 });

  var portFile = path.join(profile, "DevToolsActivePort"), port = 0;
  for (var i = 0; i < 150 && !port; i++) {
    if (fs.existsSync(portFile)) port = parseInt(fs.readFileSync(portFile, "utf8").split("\n")[0], 10) || 0;
    if (!port) await sleep(100);
  }
  if (!port) { kill(); throw new Error("Chrome opened no debugging port"); }

  var info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  var ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise(function (res, rej) { ws.onopen = res; ws.onerror = rej; });
  var nextId = 1, pending = new Map(), listeners = [];
  ws.onmessage = function (m) {
    var msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      var p = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result);
    } else if (msg.method) listeners.slice().forEach(function (fn) { fn(msg); });
  };
  /* a call that never answers would hang the run for good (a compose once
     sat an hour on one screenshot): `ms` bounds it, and a closed socket
     fails every call still waiting */
  ws.onclose = function () {
    pending.forEach(function (p) { p.rej(new Error("Chrome closed the connection")); });
    pending.clear();
  };
  function raw(method, params, sid, ms) {
    var id = nextId++;
    ws.send(JSON.stringify({ id: id, method: method, params: params || {}, sessionId: sid }));
    return new Promise(function (res, rej) {
      var timer = ms ? setTimeout(function () {
        if (!pending.has(id)) return;
        pending.delete(id);
        rej(new Error("CDP timeout: " + method + " gave no answer in " + ms / 1000 + " s"));
      }, ms) : null;
      pending.set(id, {
        res: function (v) { if (timer) clearTimeout(timer); res(v); },
        rej: function (e) { if (timer) clearTimeout(timer); rej(e); }
      });
    });
  }

  var t = await raw("Target.createTarget", { url: "about:blank" });
  var sid = (await raw("Target.attachToTarget", { targetId: t.targetId, flatten: true })).sessionId;
  var page = {
    send: function (method, params, ms) { return raw(method, params, sid, ms); },
    once: function (method) {
      return new Promise(function (res) {
        function fn(msg) {
          if (msg.method !== method || msg.sessionId !== sid) return;
          listeners.splice(listeners.indexOf(fn), 1); res(msg.params);
        }
        listeners.push(fn);
      });
    },
    on: function (method, cb) {
      listeners.push(function (msg) { if (msg.method === method && msg.sessionId === sid) cb(msg.params); });
    },
    evaluate: async function (expr, ms) {
      var r = await raw("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }, sid, ms);
      if (r.exceptionDetails) throw new Error("page: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
      return r.result ? r.result.value : undefined;
    },
    close: async function () {
      try { ws.close(); } catch (e) {}
      kill();
      await sleep(300);
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  };
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Emulation.setDeviceMetricsOverride",
    { width: opts.w, height: opts.h, deviceScaleFactor: opts.dpr || 1, mobile: !!opts.mobile });
  if (opts.log) page.on("Runtime.consoleAPICalled", function (p) {
    if (p.type === "error" || p.type === "warning")
      console.error("  [page " + p.type + "] " + p.args.map(function (a) { return a.value != null ? a.value : a.description; }).join(" "));
  });
  return page;
}
