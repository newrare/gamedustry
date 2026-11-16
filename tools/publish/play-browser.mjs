#!/usr/bin/env node
/*
  play-browser — a visible Chrome for the Play Console, driven over the
  DevTools protocol once a person has signed in to it.

    node tools/publish/play-browser.mjs open            start it (or say it runs) on the Play Console
    node tools/publish/play-browser.mjs shot [file]     screenshot of the console tab → PNG path
    node tools/publish/play-browser.mjs url             the console tab's address and title
    node tools/publish/play-browser.mjs goto <url>
    node tools/publish/play-browser.mjs eval '<js>'     run in the page, print the JSON result
    node tools/publish/play-browser.mjs click '<text>'  click the visible control whose text is <text>
    node tools/publish/play-browser.mjs press '<css>'    click the element a selector names (a radio, a checkbox)
    node tools/publish/play-browser.mjs tap '<css>' [n]  a real mouse click on the n-th visible match (dropdowns)
    node tools/publish/play-browser.mjs type '<css>' '<text>'   type into a field, replacing what it held
    node tools/publish/play-browser.mjs upload '<css>' <file…>   set the files of an <input type=file>

  Why a browser at all: the Play Developer API cannot create an app, declare
  its App content, set its category or tags — so the console's own forms are
  the only door, and this drives them. Why THIS browser: Google refuses a
  sign-in it detects as automated, so Chrome is started plainly — visible,
  no --enable-automation, no headless — on its own profile, and the person
  signs in by hand before anything attaches. The profile lives outside the
  repo, at ~/.newrare/chrome-play, so the sign-in survives between sessions;
  the debugging port answers on 127.0.0.1 only.

  It is not headless and nobody's child: the person closes it like any
  window, which is why it does not go through tools/lab/chrome.mjs (whose
  reaper kills HEADLESS orphans, and must never touch a window someone is
  using).
*/

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROFILE = path.join(os.homedir(), '.newrare', 'chrome-play');
const PORT = Number(process.env.PLAY_BROWSER_PORT || 9333);
const HOME = 'https://play.google.com/console';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  try { return await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { return null; }
}

async function open() {
  if (await targets()) { console.log(`already running on port ${PORT}`); return; }
  mkdirSync(PROFILE, { recursive: true });
  const child = spawn(CHROME, [
    `--user-data-dir=${PROFILE}`, `--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1',
    '--no-first-run', '--no-default-browser-check', '--window-size=1500,1000', HOME
  ], { detached: true, stdio: 'ignore' });
  child.unref();
  for (let i = 0; i < 50 && !(await targets()); i++) await sleep(200);
  console.log((await targets()) ? `Chrome is up (profile ${PROFILE}) — sign in, then say so` : 'Chrome did not open its debugging port');
}

/* The console's tab: the last page on play.google.com, else any page. */
export async function page() {
  const t = await targets();
  if (!t) throw new Error('no browser — run: node tools/publish/play-browser.mjs open');
  const pages = t.filter((x) => x.type === 'page');
  const p = pages.find((x) => /play\.google\.com/.test(x.url)) || pages[0];
  if (!p) throw new Error('no tab open');
  const ws = new WebSocket(p.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('cannot attach to the tab')); });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    const q = m.id && pending.get(m.id);
    if (q) { pending.delete(m.id); m.error ? q.rej(new Error(m.error.message)) : q.res(m.result); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { send, info: p, close: () => ws.close() };
}

export async function evaluate(t, expr) {
  const r = await t.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
  return r.result.value;
}

/* A control found by what it SAYS, the way a person reads the page: buttons,
   links, menu items, tabs, radios and checkboxes (by their label), the
   innermost match that is visible. Exact text first, then a prefix. */
export const FIND = `(function (want) {
  var norm = function (s) { return (s || '').replace(/\\s+/g, ' ').trim(); };
  var sel = 'button, a, [role=button], [role=menuitem], [role=tab], [role=option], [role=radio], [role=checkbox], label, mat-radio-button, mat-checkbox, material-radio, material-checkbox';
  var all = Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function (el) {
    var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  });
  var exact = all.filter(function (el) { return norm(el.innerText || el.getAttribute('aria-label')) === want; });
  var pool = exact.length ? exact : all.filter(function (el) { return norm(el.innerText || el.getAttribute('aria-label')).indexOf(want) === 0; });
  pool = pool.filter(function (el) { return !pool.some(function (o) { return o !== el && el.contains(o); }); });
  return pool[0] || null;
})`;

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'open') return open();
  const t = await page();
  try {
    if (cmd === 'url') { console.log(t.info.url + '\n' + t.info.title); return; }
    if (cmd === 'goto') { await t.send('Page.navigate', { url: args[0] }); await sleep(2500); console.log('ok'); return; }
    if (cmd === 'shot') {
      const out = args[0] || path.join(os.tmpdir(), 'play-shot.png');
      const r = await t.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(out, Buffer.from(r.data, 'base64'));
      console.log(out); return;
    }
    if (cmd === 'eval') { console.log(JSON.stringify(await evaluate(t, args[0]), null, 1)); return; }
    if (cmd === 'click') {
      const r = await evaluate(t, `(function () { var el = ${FIND}(${JSON.stringify(args[0])}); if (!el) return null;
        el.scrollIntoView({ block: 'center' }); el.click(); return (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 80); })()`);
      console.log(r === null ? `not found: ${args[0]}` : `clicked: ${r}`);
      if (r === null) process.exitCode = 1;
      await sleep(800); return;
    }
    /* By CSS rather than by text, for controls that say nothing (a radio, a
       checkbox) — the console marks most of them with a stable debug-id. */
    if (cmd === 'press') {
      const r = await evaluate(t, `(function () { var el = document.querySelector(${JSON.stringify(args[0])}); if (!el) return false;
        el.scrollIntoView({ block: 'center' }); el.click(); return true; })()`);
      console.log(r ? `pressed: ${args[0]}` : `not found: ${args[0]}`);
      if (!r) process.exitCode = 1;
      await sleep(600); return;
    }
    /* A real mouse click at the element's centre, for the controls that
       ignore a scripted el.click() (the console's dropdowns open on the
       pointer events only). An optional second argument picks the n-th match. */
    if (cmd === 'tap') {
      const box = await evaluate(t, `(function () { var all = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(args[0])}))
        .filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
        var el = all[${Number(args[1] || 0)}]; if (!el) return null; el.scrollIntoView({ block: 'center' });
        var r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      if (!box) { console.log(`not found: ${args[0]}`); process.exitCode = 1; return; }
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await t.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
      }
      console.log(`tapped: ${args[0]}`);
      await sleep(700); return;
    }
    /* Typed as a person types (Input.insertText into the focused field), so
       the console's own listeners see it — a value set from script is not
       seen by its form model. What was there is selected and replaced. */
    if (cmd === 'type') {
      const ok = await evaluate(t, `(function () { var el = document.querySelector(${JSON.stringify(args[0])}); if (!el) return false;
        el.scrollIntoView({ block: 'center' }); el.focus(); if (el.select) el.select(); return true; })()`);
      if (!ok) { console.log(`not found: ${args[0]}`); process.exitCode = 1; return; }
      await t.send('Input.insertText', { text: args[1] });
      await sleep(300);
      console.log(`typed into ${args[0]}`); return;
    }
    if (cmd === 'upload') {
      const files = args.slice(1).map((f) => path.resolve(f));
      files.forEach((f) => { if (!existsSync(f)) throw new Error('no such file: ' + f); });
      const { root } = await t.send('DOM.getDocument', { depth: -1, pierce: true });
      const { nodeId } = await t.send('DOM.querySelector', { nodeId: root.nodeId, selector: args[0] });
      if (!nodeId) throw new Error('no element for ' + args[0]);
      await t.send('DOM.setFileInputFiles', { nodeId, files });
      console.log(`set ${files.length} file(s)`); return;
    }
    console.error('usage: play-browser.mjs open | url | shot [file] | goto <url> | eval <js> | click <text> | upload <css> <file…>');
    process.exitCode = 1;
  } finally { t.close(); }
}

/* Imported by tools/publish/play-setup.mjs for the connection and the finder. */
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((e) => { console.error('play-browser:', e.message); process.exit(1); });
}
