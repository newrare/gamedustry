/**
 * tools/lab/islets.mjs — the islet library of the level map.
 *
 * assets/image/map/islets.json is the library: every islet, the brief its
 * picture was asked for, and the five islets (plus a summit) each game takes.
 * This tool reads it back:
 *
 *   node tools/lab/islets.mjs check            every game has its islets, every islet its files
 *   node tools/lab/islets.mjs list             the library as text
 *   node tools/lab/islets.mjs prompt <id>      the brief for the image model, one complete block
 *   node tools/lab/islets.mjs cut [id…]        master -> assets/image/map/<id>.webp (stale ones, or the ids named)
 *   node tools/lab/islets.mjs tint [id…]       a cloud variant's master, from its source sheet under its filter (ffmpeg)
 *   node tools/lab/islets.mjs sheets [id…]     cloud and float sheets -> their pieces, grounds -> one tiling period (--dry measures)
 *   node tools/lab/islets.mjs zones [id…]      where each islet's ground is bare -> assets/image/map/zones.json (ffmpeg)
 *   node tools/lab/islets.mjs sync             write the library's lists into the two lab pages that carry a copy
 *
 * A master is 1024 x 1536 with alpha; the cut is 720 x 1056, the master fitted
 * by its height with 8 px each side (lab/islet-template.html, `T.cut`). The
 * cut needs a headless Chrome, like encode-art: it is the WebP encoder here.
 */

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reap, reportSweep, sweep } from "./chrome.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIB = path.join(ROOT, "assets", "image", "map", "islets.json");
const MASTER = path.join(ROOT, "assets", "image", "master");
const OUT = path.join(ROOT, "assets", "image", "map");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/* The template's numbers, as percentages of the master (lab/islet-template.html, `T`). */
const T = { master: [1024, 1536], cut: [720, 1056], margin: 2, top: { x0: 9, x1: 91, y0: 7, y1: 82 },
  clear: { x0: 18, x1: 82, y0: 15, y1: 75 }, corner: 14, buffer: 2, back: 13, side: 16, front: [77, 84], cliff: 84,
  pitch: 60, summit: { x: 50, y: 42, r: 22 } };

const lib = JSON.parse(fs.readFileSync(LIB, "utf8"));
const split = (id) => { const i = id.indexOf("-"); return { family: id.slice(0, i), name: id.slice(i + 1) }; };
const masterOf = (id) => { const s = split(id); return path.join(MASTER, "game-map-" + s.family + "-islet-" + s.name + ".png"); };
const cutOf = (id) => { const s = split(id); return path.join(OUT, s.family + "-islet-" + s.name + ".webp"); };
const byId = (id) => lib.islets.find((i) => i.id === id);

/* THE BRIEF — one block, complete, for one islet. Every islet FLOATS: no
   legs, no shore. The flat zone is a real ground (grass, sand, slabs), quiet
   enough to carry the level markers and never a flat fill. */
export function prompt(id) {
  const it = byId(id);
  if (!it) throw new Error('no islet called "' + id + '"');
  if (!it.brief) throw new Error(id + " has no brief: it was painted before the library kept them");
  if (BANNED.test(JSON.stringify(it.brief))) throw new Error(id + ": its brief names dice or playing cards, which are not generated (see BANNED)");
  const b = it.brief, fam = lib.families[split(id).family], C = T.clear, under = b.under || fam.under;
  const summit = it.kind === "summit", s = T.summit;
  const lines = [
    "One single floating island for the level map of a mobile game: " + b.place + ". It is seen from above at a three-quarter angle, alone on its canvas.",
    "Canvas: portrait, " + T.master[0] + " x " + T.master[1] + " pixels (2:3). The island is centred and fills the canvas: its outline comes within " + T.margin + "% of the left, right, top and bottom edges. Its long axis is vertical. It is big: it is not a small island lost in the middle of the picture.",
    "Camera: an orthographic three-quarter view from above, pitched " + T.pitch + " degrees down from the horizon, facing the island straight on with no turn to the left or to the right. No perspective convergence, no horizon, no tilt. The top face is seen as a tall rounded rectangle, and the front cliff under it is visible.",
    "Shape: the top of the island is one flat, level plateau shaped like a rounded rectangle, taller than wide. It reaches at least from " + T.top.x0 + "% to " + T.top.x1 + "% of the width and from " + T.top.y0 + "% to " + T.top.y1 + "% of the height. The island floats in the air: under the plateau hangs " + under + ". That underside shows as a band along the bottom of the picture, from " + T.cliff + "% of the height down. There are no legs, no pillars, no columns and no feet under it, no water around it and no ground below it.",
    summit
      ? "Keep-clear zone, the most important rule: a disc " + s.r * 2 + "% of the width across, centred at " + s.x + "% of the width and " + s.y + "% of the height, is bare, level ground and nothing else: " + b.ground + ". Nothing stands in it, nothing leans over it and no shadow falls on it."
      : "Keep-clear zone, the most important rule: the rectangle from " + C.x0 + "% to " + C.x1 + "% of the width and from " + C.y0 + "% to " + C.y1 + "% of the height, with only its four corners cut off diagonally (a triangle " + T.corner + "% of the width on a side in each corner may be dressed), is bare, level ground and nothing else: " + b.ground + ". This ground is a real painted texture, with its own fine detail all over, never a flat single colour; and it stays quiet, evenly lit, mid-tone and low in contrast, because small round markers will be laid on it later. In that zone there is no object, no plant, no rock, no building, no prop, no path, no emblem, no marking, no glowing crack, no puddle, no hole, no step, no slope, and no shadow cast by anything standing around it. Nothing leans over its edge, and a margin of " + T.buffer + "% around it stays just as clear. This zone is only an instruction about where things may stand, and it is NOT drawn: no outline, no border, no panel, no frame, no change of colour, of level or of texture marks its limit, and its shape must not be readable in the picture. The same ground continues evenly from the middle of the island out to the decor and to the rim.",
    summit
      ? "Decor, only around that disc: " + b.tall + " behind it, " + b.side + " on its two sides, " + b.low + " in front of it, none taller in front than 4% of the picture."
      : "Decor, rich and specific to the place, only on the outer part of the plateau, outside that zone, and in its four cut corners. Along the back edge, in the top " + T.back + "% of the height: the tall pieces, " + b.tall + ". Down the left and right edges, in the outer " + T.side + "% of the width on each side: medium pieces standing upright, " + b.side + ". Along the front edge, between " + T.front[0] + "% and " + T.front[1] + "% of the height: low pieces only, no taller than 4% of the picture, " + b.low + ". Gaps are left between the pieces: the edge is dressed, not walled in.",
    b.mood || "",
    /* `sparse`: few pieces, at one scale — asked for where a first picture came back crowded with oversized props */
    b.sparse ? "Few objects, at one coherent scale: no more than about twelve pieces stand on the whole rim, with wide empty gaps between them. Every object keeps its true size next to the others, as in one real scene seen from one height: a coin, a chip, a duck or a bottle is tiny beside a chair, a chair is small beside a door, and nothing small is blown up to the size of furniture. Apart from the one tall piece at the back, no object is wider than 10% of the island's width. The island reads as a large, airy place." : "",
    b.wide ? "The dressed rim is narrow: the pieces hug the very edge of the plateau and the bare ground takes almost all of the top face, well beyond the keep-clear zone." : "",
    "Light: soft, from the top left. No drop shadow under the island and no shadow outside its outline.",
    "Style: hand-painted art for a casual mobile game, chunky rounded shapes, soft cel shading with a thin darker outline, saturated colours, crisp edges, readable at a small size.",
    "No text anywhere: no letters, no numbers, no words, no writing on any sign, label, banner or screen, no logo.",
    GAMING.test(id) ? NOCARDS : "",
    "No smoke, no steam, no vapour, no fog, no mist, no clouds, no dust plume.",
    "Only the object itself, free-standing: no badge, no disc, no button, no frame, no rim, no backing plate, no border, no sticker outline around it.",
    "Nothing around the subject: no sparkles, no stars, no glow, no aura, no halo, no smileys, no floating objects, no confetti, no motion lines, no decorative effects of any kind.",
    "Family-friendly cartoon art for an all-ages casual mobile game, made in line with the image platform's content policy and guidelines: no gore, no blood, no wounds, no realistic violence, no sexual content; playful, colorful and friendly.",
    "On a real transparent background, in PNG format."
  ];
  return lines.filter(Boolean).join("\n");
}

/* Band names: the manifest's, or the library's own where the manifest names none. */
function bands(slug) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, "games", slug, "manifest.json"), "utf8"));
    const b = m.web && m.web.levels && m.web.levels.bands;
    if (b && b.en) return b.en;
  } catch (e) { /* no manifest: fall through */ }
  return (lib.games[slug] && lib.games[slug].bands) || ["1", "2", "3", "4", "5"];
}

function check() {
  let bad = 0;
  const say = (s) => { bad++; console.log("  ! " + s); };
  const ids = {};
  lib.islets.forEach((i) => {
    if (ids[i.id]) say("islet listed twice: " + i.id);
    ids[i.id] = 1;
    if (!lib.families[split(i.id).family]) say(i.id + ": unknown family");
    if (!fs.existsSync(masterOf(i.id))) say(i.id + ": no master (" + path.relative(ROOT, masterOf(i.id)) + ")");
    else if (!fs.existsSync(cutOf(i.id))) say(i.id + ": master not cut — node tools/lab/islets.mjs cut");
    else if (fs.statSync(cutOf(i.id)).mtimeMs < fs.statSync(masterOf(i.id)).mtimeMs) say(i.id + ": cut older than its master");
  });
  const slugs = fs.readdirSync(path.join(ROOT, "games")).filter((g) => fs.existsSync(path.join(ROOT, "games", g, "manifest.json")));
  slugs.forEach((g) => {
    const row = lib.games[g];
    if (!row) return say(g + ": no islets given");
    if (row.islets.length !== 5) say(g + ": " + row.islets.length + " islets for 5 bands");
    row.islets.concat(row.summit).forEach((id) => { if (!ids[id]) say(g + ": takes " + id + ", which is not in the library"); });
    if (new Set(row.islets).size !== row.islets.length) say(g + ": the same islet twice");
    const s = byId(row.summit); if (s && s.kind !== "summit") say(g + ": its summit " + row.summit + " is not a summit");
  });
  Object.keys(lib.games).forEach((g) => { if (slugs.indexOf(g) < 0) say(g + ": no such game"); });
  /* the three other layers: every sheet has its pieces, every ground its tile, every game its kit */
  lib.clouds.concat(lib.floats).forEach((it) => {
    const gone = pieces(it).filter((f) => !fs.existsSync(f)).length;
    if ((it.brief || it.from) && !fs.existsSync(assetMaster(it.id))) say(it.id + ": no master (" + path.relative(ROOT, assetMaster(it.id)) + ")");
    else if (gone) say(it.id + ": " + gone + " of its " + it.count + " pieces are not cut — node tools/lab/islets.mjs sheets");
    else if ((it.brief || it.from) && stale(assetMaster(it.id), pieces(it))) say(it.id + ": pieces older than the master");
    if (fs.existsSync(path.join(OUT, it.id + "-" + nn(it.count + 1) + ".webp"))) say(it.id + ": more pieces on disk than the " + it.count + " the library counts");
  });
  PIECES.forEach((it) => {
    if (!fs.existsSync(assetMaster(it.id))) say(it.id + ": no master (" + path.relative(ROOT, assetMaster(it.id)) + ")");
    else if (stale(assetMaster(it.id), pieceFiles(it))) say(it.id + ": pieces not cut or older than the master — node tools/lab/islets.mjs sheets");
  });
  if (!fs.existsSync(ZONES)) say("no zones yet — node tools/lab/islets.mjs zones");
  else { const z = JSON.parse(fs.readFileSync(ZONES, "utf8")).zones; lib.islets.forEach((i) => { if (!z[i.id]) say(i.id + ": no zone — node tools/lab/islets.mjs zones " + i.id); else if (fs.existsSync(cutOf(i.id)) && fs.statSync(ZONES).mtimeMs < fs.statSync(cutOf(i.id)).mtimeMs) say(i.id + ": cut newer than the zones — node tools/lab/islets.mjs zones " + i.id); }); }
  lib.grounds.forEach((it) => { if (!fs.existsSync(path.join(OUT, it.id + ".webp"))) say(it.id + ": ground not cut" + (fs.existsSync(assetMaster(it.id)) ? " — node tools/lab/islets.mjs sheets" : ", and no master")); });
  slugs.forEach((g) => {
    const row = lib.games[g]; if (!row) return;
    if (!lib.grounds.find((x) => x.id === row.ground)) say(g + ": its ground " + row.ground + " is not in the library");
    if (!lib.clouds.find((x) => x.id === row.clouds)) say(g + ": its clouds " + row.clouds + " are not in the library");
    if (!row.floats || !row.floats.length) say(g + ": no floaters");
    (row.floats || []).forEach((id) => { if (!lib.floats.find((x) => x.id === id)) say(g + ": its floaters " + id + " are not in the library"); });
  });
  const used = {};
  Object.values(lib.games).forEach((r) => r.islets.concat(r.summit).forEach((id) => { used[id] = (used[id] || 0) + 1; }));
  const spare = lib.islets.filter((i) => !used[i.id]).map((i) => i.id);
  /* a master on disk the library does not list */
  fs.readdirSync(MASTER).filter((f) => /^game-map-[a-z]+-islet-.+\.png$/.test(f)).forEach((f) => {
    const m = f.match(/^game-map-([a-z]+)-islet-(.+)\.png$/);
    if (!ids[m[1] + "-" + m[2]]) say("master not in the library: " + f);
  });
  console.log(lib.grounds.length + " grounds, " + lib.clouds.length + " cloud sets, " + lib.floats.length + " floater sheets, " + PIECES.reduce((s, p) => s + p.names.length, 0) + " board pieces");
  console.log(lib.islets.length + " islets, " + slugs.length + " games" + (spare.length ? ", " + spare.length + " used by no game (" + spare.join(", ") + ")" : ""));
  console.log(bad ? bad + " to fix." : "Every band of every game has its islet, every game its ground, its clouds and its floaters, and everything its files.");
  process.exitCode = bad ? 1 : 0;
}

function list() {
  Object.keys(lib.families).forEach((f) => {
    console.log("\n" + lib.families[f].label + " — " + lib.families[f].about);
    lib.islets.filter((i) => split(i.id).family === f).forEach((i) => {
      const who = Object.keys(lib.games).filter((g) => lib.games[g].islets.concat(lib.games[g].summit).indexOf(i.id) >= 0);
      console.log("  " + i.id.padEnd(24) + (fs.existsSync(masterOf(i.id)) ? "  " : "? ") + i.title.padEnd(24) + who.join(" "));
    });
  });
  console.log("\nBy game:");
  Object.keys(lib.games).forEach((g) => {
    const b = bands(g);
    console.log("  " + g.padEnd(14) + lib.games[g].islets.map((id, k) => b[k] + " = " + id).join(" · "));
  });
}

/* ---- the cut: a headless Chrome is the WebP encoder ---------------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launchChrome(profileDir) {
  const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profileDir, "--disable-gpu",
    "--mute-audio", "--no-first-run", "--force-device-scale-factor=1", "about:blank"], { stdio: "ignore" });
  const portFile = path.join(profileDir, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) { const txt = fs.readFileSync(portFile, "utf8").split("\n"); if (txt[0]) return { child, port: parseInt(txt[0], 10) }; }
    await sleep(100);
  }
  child.kill();
  throw new Error("Chrome did not open a debugging port — is it installed at " + CHROME + "?");
}
async function cdp(port) {
  const info = await (await fetch("http://127.0.0.1:" + port + "/json/version")).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1; const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); if (msg.error) p.rej(new Error(msg.error.message)); else p.res(msg.result); }
  };
  const send = (method, params, sessionId) => { const id = nextId++; ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); return new Promise((res, rej) => pending.set(id, { res, rej })); };
  return { send, close: () => ws.close() };
}
/* the master fitted by its height into the 720 x 1056 box, centred */
const cutJs = (b64) => "(async () => {" +
  'const img = new Image(); img.src = "data:image/png;base64,' + b64 + '"; await img.decode();' +
  "const W = " + T.cut[0] + ", H = " + T.cut[1] + ", w = Math.round(img.width * H / img.height);" +
  'const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");' +
  'g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(img, Math.round((W - w) / 2), 0, w, H);' +
  'const u = c.toDataURL("image/webp", 0.9); if (u.indexOf("data:image/webp") !== 0) throw new Error("this Chrome did not encode WebP");' +
  "return u; })()";

async function cut(only) {
  let jobs = lib.islets.map((i) => i.id).filter((id) => fs.existsSync(masterOf(id)));
  if (only.length) { only.forEach((id) => { if (!byId(id)) throw new Error('no islet called "' + id + '"'); }); jobs = jobs.filter((id) => only.indexOf(id) >= 0); }
  else jobs = jobs.filter((id) => !fs.existsSync(cutOf(id)) || fs.statSync(cutOf(id)).mtimeMs < fs.statSync(masterOf(id)).mtimeMs);
  if (!jobs.length) return console.log("Nothing to cut.");
  reportSweep(sweep("cut-islets-"));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "cut-islets-"));
  const chrome = await launchChrome(profileDir);
  const kill = reap(chrome.child, { label: "cut-islets", deadlineMs: Math.max(5 * 60 * 1000, jobs.length * 20 * 1000) });
  let client;
  try {
    client = await cdp(chrome.port);
    const t = await client.send("Target.createTarget", { url: "about:blank" });
    const a = await client.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
    await client.send("Runtime.enable", {}, a.sessionId);
    for (const id of jobs) {
      const r = await client.send("Runtime.evaluate", { expression: cutJs(fs.readFileSync(masterOf(id)).toString("base64")), returnByValue: true, awaitPromise: true }, a.sessionId);
      if (r.exceptionDetails) throw new Error(id + ": " + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
      const u = r.result.value, buf = Buffer.from(u.slice(u.indexOf(",") + 1), "base64");
      fs.writeFileSync(cutOf(id), buf);
      console.log("  " + id.padEnd(26) + (buf.length / 1024).toFixed(0).padStart(5) + " KB");
    }
  } finally {
    if (client) client.close();
    kill();
    try { fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch (e) { console.error("(left " + profileDir + " behind: " + e.code + ")"); }
  }
  console.log(jobs.length + " cut into assets/image/map/");
}

/* ==========================================================================
   THE THREE OTHER LAYERS OF A MAP — grounds, clouds, floats.
   An asset is named by its id: its master is assets/image/master/game-map-<id>.png.
   A ground is cut into ONE file (<id>.webp, one vertical period); a cloud or a
   float SHEET is cut into its pieces, biggest first (<id>-NN.webp).
   ========================================================================== */
const assetMaster = (id) => path.join(MASTER, "game-map-" + id + ".png");
const PIECES = lib.pieces || [];
const kindOf = (id) => (lib.floats.find((x) => x.id === id) ? "float" : lib.clouds.find((x) => x.id === id) ? "cloud" : lib.grounds.find((x) => x.id === id) ? "ground" : PIECES.find((x) => x.id === id) ? "piece" : null);
const asset = (id) => lib.floats.find((x) => x.id === id) || lib.clouds.find((x) => x.id === id) || lib.grounds.find((x) => x.id === id) || PIECES.find((x) => x.id === id);
/* a piece of the board is cut by NAME (piece-<name>.webp), in the order of its sheet's grid */
const pieceFiles = (it) => it.names.map((n) => path.join(OUT, "piece-" + n + ".webp"));
const nn = (v) => (v < 10 ? "0" : "") + v;
const pieces = (it) => Array.from({ length: it.count }, (_, k) => path.join(OUT, it.id + "-" + nn(k + 1) + ".webp"));
const CLOSING = [
  "Light: soft, from the top left.",
  "Style: hand-painted art for a casual mobile game, chunky rounded shapes, soft cel shading with a thin darker outline, saturated colours, crisp edges, readable at a small size.",
  "No text anywhere: no letters, no numbers, no words, no writing on any sign, label, banner or screen, no logo.",
  "No smoke, no steam, no vapour, no fog, no mist, no dust plume."
];
const LAST = [
  "Nothing around the subject: no sparkles, no stars, no glow, no aura, no halo, no smileys, no floating objects, no confetti, no motion lines, no decorative effects of any kind.",
  "Family-friendly cartoon art for an all-ages casual mobile game, made in line with the image platform's content policy and guidelines: no gore, no blood, no wounds, no realistic violence, no sexual content; playful, colorful and friendly."
];
/* THE HOUSE RULE (2026-11-23): no dice and no playing cards in a generated picture. An image model gets them wrong
   often enough (pips that do not add up, suits half drawn) that the user asked for none: a card room is told by its
   felt, its chips, its suit-shaped tokens. `prompt` refuses a brief that names them. */
const BANNED = /\b(dice|die|playing cards?|deck of cards|cards? (showing|whose))\b/i;
const GAMING = /casino|cards/, NOCARDS = "No playing card and no dice anywhere in the picture: not on the table, not in a hand, not as a decoration.";
const BARE = "Only the object itself, free-standing: no badge, no disc, no button, no frame, no rim, no backing plate, no border, no sticker outline around it.";
const ALPHA = "On a real transparent background, in PNG format.";

function promptAsset(id) {
  const it = asset(id), kind = kindOf(id);
  if (!it) throw new Error('nothing called "' + id + '" in the library');
  if (!it.brief) throw new Error(id + " has no brief" + (it.from ? ": it is " + it.from + " under a filter" : ": it was painted before the library kept them"));
  const b = it.brief;
  if (BANNED.test(JSON.stringify(b))) throw new Error(id + ": its brief names dice or playing cards, which are not generated (see BANNED)");
  if (kind === "float") {
    const sea = id.indexOf("sea-") === 0;
    return [
      "A sprite sheet of nine separate small objects for the level map of a mobile game.",
      "Canvas: square, 1024 x 1024 pixels. The nine objects stand in a grid of three rows and three columns, each one centred in its own cell, with a wide empty gap between any two: no object touches or overlaps another, and none touches the edge of the canvas.",
      "Sizes: the three objects of the top row are the largest, about 260 pixels wide. The three of the middle row are medium, about 200 pixels wide. The three of the bottom row are small, about 130 pixels wide.",
      "The nine objects, from left to right and from top to bottom: " + b.pieces.map((p, k) => (k + 1) + ". " + p).join("; ") + ".",
      b.look,
      sea ? "Each object floats on the sea: a small ring of white foam and turquoise water hugs its base and is part of the object. There is no other water in the picture."
          : b.pieces.some((x) => /chunk|clump/.test(x))
            ? "Each object floats in the air on its own. A chunk of rock or ground is a small clump that tapers downwards to a rough point, with nothing under it. Every other object floats bare: no rock, no clump of earth and no pedestal is added under it."
            : "Each object floats in the air on its own, bare: there is nothing under it, no rock, no clump of earth or grass, no pedestal and no base.",
      "The background is fully transparent everywhere between the objects: no haze, no gradient, no tint, no backdrop.",
      "All nine are seen from above at the same three-quarter angle. No drop shadow under any object.",
      GAMING.test(id) ? NOCARDS : ""
    ].concat(CLOSING, [BARE], LAST, [ALPHA]).filter(Boolean).join("\n");
  }
  /* the pieces of a board: icons in the shell's own painted look (the gift boxes,
     the trophy, the coin), handed to the model as a style reference with -i */
  /* nine icons on a square 3 x 3 grid; up to four (a later sheet) stand in one row, five or six in two rows of three */
  if (kind === "piece") { const n = b.pieces.length, w = ["", "one", "two", "three", "four", "five", "six"][n] || String(n), grid = n > 6, two = n > 4 && !grid; return [
    "A sprite sheet of " + (grid ? "nine" : w) + " separate game icons for the level map of a casual mobile game: the pieces that stand on the map's roads.",
    grid ? "Canvas: square, 1024 x 1024 pixels. The nine icons stand in a grid of three rows and three columns, each one centred in its own cell, all about the same size (about 230 pixels across), with a wide empty gap between any two: no icon touches or overlaps another, and none touches the edge of the canvas."
      : two ? "Canvas: landscape, 1536 x 1024 pixels. The " + w + " icons stand in two rows of three, each one centred in its own cell, with a wide empty gap between any two: no icon touches or overlaps another, and none touches the edge of the canvas."
      : "Canvas: landscape, 1536 x 1024 pixels. The " + w + " icons stand side by side in one row across the middle of the canvas, each one centred in its own equal part of the width, all about the same size (about " + (n > 3 ? 300 : 340) + " pixels across), with a wide empty gap between any two: no icon touches or overlaps another, and none touches the edge of the canvas.",
    "The " + (grid ? "nine" : w) + " icons, from left to right" + (grid || two ? " and from top to bottom" : "") + ":",
    ...b.pieces.map((p, k) => (k + 1) + ". " + p),
    grid ? "Style: match the rendering of the attached reference picture (the gift boxes, the trophy, the medal, the star and the coin): glossy, polished cartoon icons with smooth rounded volumes, rich saturated colours, soft gradients and bright specular highlights, no hard black outline. The nine icons look like one family made by the same artist."
      : "Style: match the rendering of the attached reference picture, an earlier sheet of the same family of map pieces: glossy, polished cartoon icons with smooth rounded volumes, rich saturated colours, soft gradients and bright specular highlights, no hard black outline. The new icons look made by the same artist as that sheet.",
    "All " + (grid ? "nine" : w) + " are seen from the front and slightly from above, at the same angle, lit softly from the top left. No drop shadow under any icon, no ground under them, no pedestal.",
    "The background is fully transparent everywhere between the icons: no haze, no gradient, no tint, no backdrop." + (grid ? " The blue of the reference picture is not part of this picture." : ""),
    "No text anywhere: no letters, no numbers, no words, no writing on any sign or banner, no logo.",
    BARE
  ].concat(LAST, [ALPHA]).join("\n"); }
  if (kind === "cloud") return [
    "A sprite sheet of nine separate clouds for the level map of a mobile game: " + b.what + ".",
    "Canvas: landscape, 1536 x 1024 pixels. The nine clouds stand in three rows of three, each one centred in its own cell, with a wide empty gap between any two: no cloud touches or overlaps another, and none touches the edge of the canvas.",
    "Sizes: the top row holds three big, tall, puffy clouds, about 420 pixels wide. The middle row holds three long, flat clouds, about 380 pixels wide and thin. The bottom row holds three small clouds, about 200 pixels wide.",
    "Every cloud has a flat-ish base and a rounded top, and no two are alike.",
    b.look
  ].concat(CLOSING.slice(0, 3), [BARE], LAST, [ALPHA]).join("\n");
  return [
    "A seamless, tileable texture for the background of the level map of a mobile game: " + b.what + ".",
    "Canvas: portrait, 1024 x 1536 pixels. The texture fills the whole canvas from edge to edge and is fully opaque: no transparency, no border, no frame, no vignette.",
    "It is an even, all-over pattern at one scale, with no focal point and nothing that stands out: islands, clouds and buttons will be laid over it, so it stays quiet and low in contrast. It repeats vertically: what leaves by the bottom edge comes back by the top edge.",
    "The view is straight from above, flat, with no horizon and no perspective.",
    b.look
  ].concat(CLOSING, LAST).join("\n");
}

/* cut a sheet into its pieces: components of the alpha, joined when a few px apart, biggest first */
const sheetJs = (b64, target, count, grid) => "(async () => {" +
  'const img = new Image(); img.src = "data:image/png;base64,' + b64 + '"; await img.decode();' +
  "const W = img.width, H = img.height, q = 3, mw = Math.ceil(W / q), mh = Math.ceil(H / q);" +
  'const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);' +
  "const px = g.getImageData(0, 0, W, H).data, raw = new Uint8Array(mw * mh);" +
  "for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 40) raw[((y / q) | 0) * mw + ((x / q) | 0)] = 1;" +
  /* dilate by one cell (3 to 6 px), so a crumb standing off its piece stays with it */
  "const m = new Uint8Array(mw * mh); for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { if (!raw[y * mw + x]) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < mh && xx >= 0 && xx < mw) m[yy * mw + xx] = 1; } }" +
  "const lab = new Int32Array(mw * mh), comps = []; let n = 0;" +
  "for (let i = 0; i < mw * mh; i++) { if (!m[i] || lab[i]) continue; n++; const st = [i]; lab[i] = n; const b = { n, a: 0, x0: mw, y0: mh, x1: 0, y1: 0 };" +
  "  while (st.length) { const k = st.pop(), x = k % mw, y = (k / mw) | 0; if (raw[k]) { b.a++; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; }" +
  "    if (x > 0 && m[k - 1] && !lab[k - 1]) { lab[k - 1] = n; st.push(k - 1); } if (x < mw - 1 && m[k + 1] && !lab[k + 1]) { lab[k + 1] = n; st.push(k + 1); }" +
  "    if (y > 0 && m[k - mw] && !lab[k - mw]) { lab[k - mw] = n; st.push(k - mw); } if (y < mh - 1 && m[k + mw] && !lab[k + mw]) { lab[k + mw] = n; st.push(k + mw); } }" +
  "  comps.push(b); }" +
  "comps.sort((p, r) => r.a - p.a); const big = comps[0].a, keep = comps.filter((b) => b.a > big / 60).slice(0, " + (count || 99) + ");" +
  /* a sheet of named pieces reads its grid row by row, and every piece is brought to `target` on its own */
  (grid ? "const row = (b) => Math.floor((b.y0 + b.y1) / 2 / (mh / 3)); keep.sort((p, r) => row(p) - row(r) || p.x0 - r.x0);" : "") +
  /* the biggest piece is cut to `target` px on its long side, and the others keep their size next to it */
  "const out = [], fit = (b) => " + target + " / Math.max((b.x1 - b.x0 + 1) * q, (b.y1 - b.y0 + 1) * q);" +
  "for (const b of keep) { const scale = fit(" + (grid ? "b" : "keep[0]") + "); const x0 = Math.max(0, b.x0 * q - 2), y0 = Math.max(0, b.y0 * q - 2), x1 = Math.min(W, (b.x1 + 1) * q + 2), y1 = Math.min(H, (b.y1 + 1) * q + 2), w = x1 - x0, h = y1 - y0;" +
  "  const d = g.getImageData(x0, y0, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[(((y0 + y) / q) | 0) * mw + (((x0 + x) / q) | 0)] !== b.n) d.data[(y * w + x) * 4 + 3] = 0;" +
  '  const t = document.createElement("canvas"); t.width = w; t.height = h; t.getContext("2d").putImageData(d, 0, 0);' +
  "  const ow = Math.max(1, Math.round(w * scale)), oh = Math.max(1, Math.round(h * scale));" +
  '  const o = document.createElement("canvas"); o.width = ow; o.height = oh; const og = o.getContext("2d"); og.imageSmoothingEnabled = true; og.imageSmoothingQuality = "high"; og.drawImage(t, 0, 0, ow, oh);' +
  '  out.push({ uri: o.toDataURL("image/webp", 0.9), w: ow, h: oh, bw: w, bh: h }); }' +
  "return { W, H, found: comps.length, out }; })()";

/* a ground: the master at 720 wide, asked for as a texture that repeats; its top is faded over its own
   bottom on a THIN band (3%), which hides the seam's line — a wide fade doubles every gear and wave it crosses */
const groundJs = (b64) => "(async () => {" +
  'const img = new Image(); img.src = "data:image/png;base64,' + b64 + '"; await img.decode();' +
  "const W = 720, h = Math.round(img.height * W / img.width), O = Math.round(h * 0.03), P = h - O;" +
  'const c = document.createElement("canvas"); c.width = W; c.height = P; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, W, h);' +
  'const t = document.createElement("canvas"); t.width = W; t.height = O; const tg = t.getContext("2d"); tg.imageSmoothingQuality = "high"; tg.drawImage(img, 0, -P, W, h);' +
  'const gr = tg.createLinearGradient(0, 0, 0, O); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); tg.globalCompositeOperation = "destination-in"; tg.fillStyle = gr; tg.fillRect(0, 0, W, O);' +
  "g.drawImage(t, 0, 0);" +
  'return { uri: c.toDataURL("image/webp", 0.86), w: W, h: P }; })()';

/* the long side of a sheet's biggest piece, in px of the 720 frame: what the first sheets were cut to */
const CUT = { cloud: 520, float: 230, piece: 200 };

async function withChrome(label, n, fn) {
  reportSweep(sweep("cut-islets-"));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "cut-islets-"));
  const chrome = await launchChrome(profileDir);
  const kill = reap(chrome.child, { label, deadlineMs: Math.max(5 * 60 * 1000, n * 30 * 1000) });
  let client;
  try {
    client = await cdp(chrome.port);
    const t = await client.send("Target.createTarget", { url: "about:blank" });
    const a = await client.send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
    await client.send("Runtime.enable", {}, a.sessionId);
    await fn(async (expression) => {
      const r = await client.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, a.sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
      return r.result.value;
    });
  } finally {
    if (client) client.close();
    kill();
    try { fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch (e) { console.error("(left " + profileDir + " behind: " + e.code + ")"); }
  }
}
const save = (uri, file) => { const buf = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64"); fs.writeFileSync(file, buf); return buf.length; };
const stale = (master, files) => files.some((f) => !fs.existsSync(f) || fs.statSync(f).mtimeMs < fs.statSync(master).mtimeMs);

/* a cloud variant that is another sheet under a colour filter: ffmpeg writes its master, alpha kept */
function tint(only) {
  lib.clouds.filter((c) => c.from && (!only.length || only.indexOf(c.id) >= 0)).forEach((c) => {
    const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-i", assetMaster(c.from), "-filter_complex",
      "[0]format=rgba,split[c][a];[c]" + c.filter + ",format=rgba[cc];[a]alphaextract[aa];[cc][aa]alphamerge", assetMaster(c.id)], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(c.id + ": ffmpeg said " + (r.stderr || r.error));
    console.log("  " + c.id + " = " + c.from + " under " + c.filter);
  });
}

/* masters -> cuts, for the sheets and the grounds that carry a brief or a filter (the first ones were cut by hand and are left alone) */
async function sheets(only, opts) {
  const mine = (it) => (only.length ? only.indexOf(it.id) >= 0 : (it.brief || it.from) && fs.existsSync(assetMaster(it.id)));
  const sh = lib.clouds.concat(lib.floats).filter(mine).filter((it) => fs.existsSync(assetMaster(it.id)) && (only.length || stale(assetMaster(it.id), pieces(it))));
  const pc = PIECES.filter((it) => (only.length ? only.indexOf(it.id) >= 0 : true) && fs.existsSync(assetMaster(it.id)) && (only.length || stale(assetMaster(it.id), pieceFiles(it))));
  const gr = lib.grounds.filter(mine).filter((it) => fs.existsSync(assetMaster(it.id)) && (only.length || stale(assetMaster(it.id), [path.join(OUT, it.id + ".webp")])));
  if (!sh.length && !gr.length && !pc.length) return console.log("Nothing to cut.");
  await withChrome("cut-sheets", sh.length + gr.length + pc.length, async (run) => {
    for (const it of pc) {
      const r = await run(sheetJs(fs.readFileSync(assetMaster(it.id)).toString("base64"), CUT.piece, it.names.length, true));
      if (r.out.length !== it.names.length) throw new Error(it.id + ": " + r.out.length + " pieces found, it names " + it.names.length);
      let kb = 0; r.out.forEach((o, k) => { kb += save(o.uri, pieceFiles(it)[k]); });
      console.log("  " + it.id.padEnd(24) + r.out.length + " pieces  " + (kb / 1024).toFixed(0).padStart(4) + " KB  " + it.names.join(" "));
    }
    for (const it of sh) {
      const kind = kindOf(it.id), b64 = fs.readFileSync(assetMaster(it.id)).toString("base64");
      const r = await run(sheetJs(b64, CUT[kind], opts.dry ? 0 : it.count));
      if (opts.dry) { console.log("  " + it.id + "  " + r.W + "x" + r.H + "  " + r.found + " components, " + r.out.length + " pieces: " + r.out.map((o) => o.bw + "x" + o.bh).join(" ")); continue; }
      if (r.out.length !== it.count) console.log("  ! " + it.id + ": " + r.out.length + " pieces found, the library says " + it.count);
      let kb = 0; r.out.forEach((o, k) => { kb += save(o.uri, path.join(OUT, it.id + "-" + nn(k + 1) + ".webp")); });
      console.log("  " + it.id.padEnd(24) + r.out.length + " pieces  " + (kb / 1024).toFixed(0).padStart(4) + " KB  " + r.out.map((o) => o.w).join(" "));
    }
    for (const it of gr) {
      const r = await run(groundJs(fs.readFileSync(assetMaster(it.id)).toString("base64")));
      console.log("  " + it.id.padEnd(24) + r.w + "x" + r.h + "  " + (save(r.uri, path.join(OUT, it.id + ".webp")) / 1024).toFixed(0) + " KB");
    }
  });
}

/* THE ZONES — where an islet's ground is really bare, read off its cut. The
   template promises a clear rectangle, and a painted islet keeps that promise
   only roughly: a palm tree leans in, a crystal stands on a corner, the cliff
   starts higher. So the level map does not trust the template, it reads this:
   a grid of 20 x 30 cells of 36 px over the 720 x 1056 cut, a cell kept when
   72% of it is opaque and close to the ground's own colour (the median of the
   middle of the plateau, in Lab, within 20) and it holds no more edges than
   the middle does (a prop the colour of the ground still has an outline),
   and only the cells joined to the middle, a hole of up to three cells
   enclosed by that ground (a tuft, a leaf, a coin) counted as ground.
   Layout F of lab/mobile-stages.html fits each band's board into it.
   One hex string an islet, 4 cells a digit, row by row. */
const ZONES = path.join(OUT, "zones.json"), ZG = { nx: 20, ny: 30, cell: 36 };
const toLab = (r, g, b) => {
  const f = (c) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = f(r), G = f(g), B = f(b), h = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = h((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = h(R * 0.2126 + G * 0.7152 + B * 0.0722), z = h((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
function zoneOf(file) {
  const [W, H] = T.cut, { nx, ny, cell: C } = ZG;
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 26 });
  if (r.status !== 0 || r.stdout.length !== W * H * 4) throw new Error(path.basename(file) + ": ffmpeg could not read it as " + W + "x" + H);
  const px = r.stdout, L = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) L.set(toLab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), i * 3);
  const core = [];
  for (let y = Math.round(H * 0.36); y < H * 0.56; y += 2) for (let x = Math.round(W * 0.38); x < W * 0.62; x += 2) core.push(y * W + x);
  const med = [0, 1, 2].map((c) => { const v = core.map((i) => L[i * 3 + c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const near = (i) => px[i * 4 + 3] > 200 && Math.hypot(L[i * 3] - med[0], L[i * 3 + 1] - med[1], L[i * 3 + 2] - med[2]) < 20;
  /* a prop the colour of the ground (a hay bale on golden paper, ice on snow) is told by its EDGES:
     the outline and the shading of an object, where the ground has a grain and nothing stronger */
  const G = new Float32Array(W * H), l = (x, y) => L[(y * W + x) * 3];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const gx = l(x + 1, y - 1) + 2 * l(x + 1, y) + l(x + 1, y + 1) - l(x - 1, y - 1) - 2 * l(x - 1, y) - l(x - 1, y + 1);
    const gy = l(x - 1, y + 1) + 2 * l(x, y + 1) + l(x + 1, y + 1) - l(x - 1, y - 1) - 2 * l(x, y - 1) - l(x + 1, y - 1);
    G[y * W + x] = Math.hypot(gx, gy);
  }
  const cg = core.map((i) => G[i]).sort((a, b) => a - b), E = Math.max(40, cg[Math.floor(cg.length * 0.97)] * 1.6);
  const free = [], edge = [];
  for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
    let ok = 0, n = 0, e = 0;
    for (let y = cy * C; y < Math.min(H, cy * C + C); y += 2) for (let x = cx * C; x < cx * C + C; x += 2) { n++; const i = y * W + x; if (near(i)) ok++; if (G[i] > E) e++; }
    free.push(ok / n >= 0.72); edge.push(e / n);
  }
  const mid = [];
  for (let cy = 11; cy < 17; cy++) for (let cx = 7; cx < 13; cx++) mid.push(edge[cy * nx + cx]);
  mid.sort((a, b) => a - b);
  const EF = Math.max(0.07, mid[Math.floor(mid.length * 0.9)] * 2.5);
  free.forEach((f, k) => { if (f && edge[k] > EF) free[k] = false; });
  /* a lone cell of decor (a tuft, a pebble) enclosed by bare ground is ground */
  free.slice().forEach((f, k) => { const x = k % nx, y = (k / nx) | 0;
    if (!f && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => free[(y + b) * nx + x + a] && x + a >= 0 && x + a < nx).length >= 4) free[k] = true; });
  const keep = free.map(() => 0), q = [], seed = Math.round(ny * 0.45) * nx + nx / 2;
  if (free[seed]) { keep[seed] = 1; q.push(seed); }
  while (q.length) {
    const k = q.pop(), x = k % nx, y = (k / nx) | 0;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const X = x + a, Y = y + b, j = Y * nx + X; if (X >= 0 && X < nx && Y >= 0 && Y < ny && free[j] && !keep[j]) { keep[j] = 1; q.push(j); } });
  }
  /* a hole of one to three cells enclosed by that ground (a tuft, a leaf, a coin) is a detail of the
     ground, not decor: it is filled. A bigger one, or one open to the rim, is a real object. */
  const seen = keep.map(() => 0);
  keep.forEach((v, k0) => {
    if (v || seen[k0]) return;
    const comp = [k0], st = [k0]; let open = false; seen[k0] = 1;
    while (st.length) {
      const k = st.pop(), x = k % nx, y = (k / nx) | 0;
      if (x === 0 || y === 0 || x === nx - 1 || y === ny - 1) open = true;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const X = x + a, Y = y + b, j = Y * nx + X; if (X >= 0 && X < nx && Y >= 0 && Y < ny && !keep[j] && !seen[j]) { seen[j] = 1; comp.push(j); st.push(j); } });
    }
    if (!open && comp.length <= 3) comp.forEach((k) => { keep[k] = 1; });
  });
  let hex = "";
  for (let i = 0; i < keep.length; i += 4) hex += (keep[i] * 8 + keep[i + 1] * 4 + keep[i + 2] * 2 + keep[i + 3]).toString(16);
  return { hex, cells: keep.reduce((a, b) => a + b, 0) };
}
function zones(only) {
  const old = fs.existsSync(ZONES) ? JSON.parse(fs.readFileSync(ZONES, "utf8")).zones : {}, out = {};
  lib.islets.forEach((it) => {
    const f = cutOf(it.id);
    if (!fs.existsSync(f)) return console.log("  " + it.id + ": no cut yet");
    if (only.length && only.indexOf(it.id) < 0 && old[it.id]) { out[it.id] = old[it.id]; return; }
    const z = zoneOf(f); out[it.id] = z.hex;
    console.log("  " + it.id.padEnd(28) + z.cells + " cells of bare ground" + (z.cells < 120 ? "  (small)" : ""));
  });
  fs.writeFileSync(ZONES, JSON.stringify({ note: "GENERATED by node tools/lab/islets.mjs zones, never edited by hand: where each islet's ground is bare, " + ZG.nx + " x " + ZG.ny + " cells of " + ZG.cell + " px over the " + T.cut.join(" x ") + " cut, one hex digit for four cells, row by row.", grid: [ZG.nx, ZG.ny], cell: ZG.cell, zones: out }, null, 1) + "\n");
  console.log(Object.keys(out).length + " zones in " + path.relative(ROOT, ZONES) + ". Run sync to hand them to lab/mobile-stages.html.");
}

/* Two lab pages carry their own copy of the lists, because they open over
   file:// and cannot fetch the JSON: lab/mobile-stages.html (`XMAP` islets,
   `XGAME`, `ZONES`) and lab/islet-template.html (`LIB`). `sync` rewrites
   them. */
function sync() {
  const fam = {}, all = {};
  lib.islets.forEach((i) => { const s = split(i.id); (all[s.family] = all[s.family] || []).push(s.name); if (i.kind !== "summit") (fam[s.family] = fam[s.family] || []).push(s.name); });
  let p = path.join(ROOT, "lab", "mobile-stages.html"), t = fs.readFileSync(p, "utf8");
  const tail = (id, head) => (id === head ? "" : id.slice(head.length + 1));
  Object.keys(lib.families).forEach((f) => {
    const at = t.search(new RegExp("\\n    " + f + ":\\s+\\{ label:")), end = t.indexOf("\n    ", at + 6) < 0 ? t.length : t.indexOf(" },\n", at) + 3;
    if (at < 0) throw new Error("mobile-stages.html: no theme " + f);
    const stop = t.indexOf("rim:", at);
    let blk = t.slice(at, stop);
    const sub = (re, to) => { if (!re.test(blk)) throw new Error("mobile-stages.html: " + f + " has no " + re); blk = blk.replace(re, to); };
    sub(/grounds:\[[^\]]*\]/, "grounds:" + JSON.stringify(lib.grounds.filter((g) => g.id.indexOf(f + "-background") === 0).map((g) => tail(g.id, f + "-background")).sort((x, y) => (x === "") ? -1 : (y === "") ? 1 : 0)).replace(/,/g, ", "));   // the theme's own first
    sub(/islets:"[^"]*"/, 'islets:"' + fam[f].join(" ") + '"');
    sub(/floats:\{[^}]*\}/, "floats:{ " + lib.floats.filter((x) => x.id.indexOf(f + "-float-") === 0).map((x) => JSON.stringify(tail(x.id, f + "-float")) + ":" + x.count).join(", ") + " }");
    sub(/covers:\{[^}]*\}/, "covers:{ " + lib.clouds.filter((x) => x.id.indexOf(f + "-cloud") === 0).map((x) => JSON.stringify(tail(x.id, f + "-cloud")) + ":[" + x.count + ', "' + x.fog + '"]').join(", ") + " }");
    t = t.slice(0, at) + blk + t.slice(stop);
  });
  const a = t.indexOf("  const XGAME = {"), b = t.indexOf("  };", a) + 4;
  const rows = Object.keys(lib.games).map((g) => {
    const r = lib.games[g], th = r.theme, name = (id) => (split(id).family === th ? split(id).name : id.replace("-", "/"));
    const row = [th, tail(r.ground, th + "-background"), r.islets.map(name).join(" "), r.summit === th + "-summit" ? "" : name(r.summit),
      tail(r.clouds, th + "-cloud"), r.floats.map((id) => tail(id, th + "-float")).join(" ")];
    return "    " + (g + ":").padEnd(15) + JSON.stringify(row).replace(/","/g, '", "');
  });
  t = t.slice(0, a) + "  const XGAME = {\n" + rows.join(",\n") + "\n  };" + t.slice(b);
  const zs = fs.existsSync(ZONES) ? JSON.parse(fs.readFileSync(ZONES, "utf8")).zones : {}, za = t.indexOf("  const ZONES = {"), zb = t.indexOf("  };", za) + 4;
  if (za < 0) throw new Error("mobile-stages.html: no ZONES table");
  t = t.slice(0, za) + "  const ZONES = {\n" + Object.keys(zs).map((id) => "    " + JSON.stringify(id) + ':"' + zs[id] + '"').join(",\n") + "\n  };" + t.slice(zb);
  fs.writeFileSync(p, t);
  p = path.join(ROOT, "lab", "islet-template.html"); t = fs.readFileSync(p, "utf8");
  const c = t.indexOf("  const LIB = {"), d = t.indexOf("  };", c) + 4;
  fs.writeFileSync(p, t.slice(0, c) + "  const LIB = {\n" + Object.keys(lib.families).map((f) => "    " + f + ":" + JSON.stringify(all[f])).join(",\n") + "\n  };" + t.slice(d));
  console.log("lab/mobile-stages.html and lab/islet-template.html follow the library.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2);
  const ids = rest.filter((a) => a[0] !== "-");
  const run = { check, list, sync, zones: () => zones(ids), prompt: () => console.log(byId(rest[0]) ? prompt(rest[0]) : promptAsset(rest[0])), cut: () => cut(rest),
    tint: () => tint(ids), sheets: () => sheets(ids, { dry: rest.indexOf("--dry") >= 0 }) }[cmd];
  if (!run) { console.log("usage: node tools/lab/islets.mjs check | list | prompt <id> | cut [id…] | tint [id…] | sheets [id…] [--dry] | zones [id…] | sync"); process.exit(1); }
  Promise.resolve(run()).catch((e) => { console.error("islets: " + e.message); process.exit(1); });
}
