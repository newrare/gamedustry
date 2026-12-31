#!/usr/bin/env node
/* Balance bench for games/pawko: the Game module of game.js run in Node with
 * the motor stubbed — no browser, a full game in a few milliseconds. It plays
 * each level of the climb with its tune (web.levels.tune), a pilot choosing one
 * card a wave, and prints the scores against the level's objective.
 *
 *   node tools/lab/bench-pawko.mjs                          # a sample of levels, 40 games each
 *   node tools/lab/bench-pawko.mjs --levels 1,9,30 --seeds 60
 *   node tools/lab/bench-pawko.mjs --pilot random           # picks any playable card ("smart": by value)
 *   node tools/lab/bench-pawko.mjs --force ice,snowball,cryo,heavy,portal   # the opening hand, forced
 *   node tools/lab/bench-pawko.mjs --render --verbose       # runs Game.render() too, names a stuck game
 *   node tools/lab/bench-pawko.mjs --json                   # one line of percentiles a level
 *   node tools/lab/bench-pawko.mjs <game.js> <manifest.json> ...   # another copy of the game
 *
 * It is what GOALS in games/pawko/game.js was measured with (both pilots, 60
 * seeds a level): re-run it when a card, a jinx or the tune changes. "stuck"
 * counts the games that never ended (a soft lock), "busts" the pegs a jammed
 * ball blew up, and the last line the notices and the busts by kind.
 * Level 0 is the endless run. */
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const args = process.argv.slice(2);
const files = args[0] && !args[0].startsWith("--");
const gamePath = files ? args[0] : path.join(ROOT, "games/pawko/game.js");
const manPath = files ? args[1] : path.join(ROOT, "games/pawko/manifest.json");
function opt(name, def) { const i = args.indexOf("--" + name); return i < 0 ? def : args[i + 1]; }
const LEVELS = opt("levels", "1,2,4,6,8,10,12,15,18,21,24,27,30").split(",").map(Number);
const SEEDS = +opt("seeds", 40);
const PILOT = opt("pilot", "smart");
const VERBOSE = args.includes("--verbose");
const RENDER = args.includes("--render");
const FORCE = opt("force", "");

const src = readFileSync(gamePath, "utf8");
const manifest = JSON.parse(readFileSync(manPath, "utf8"));

// seeded Math.random
let rs = 1;
function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
Math.random = rnd;

function noop() {}
function proxy() {
  const f = function () { return p; };
  const p = new Proxy(f, {
    get(t, k) {
      if (k === "width" || k === "height") return 100;
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === "measureText") return () => ({ width: 40 });
      return p;
    },
    set() { return true; },
    apply() { return p; }
  });
  return p;
}
const counters = {};
function count(k, n) { counters[k] = (counters[k] || 0) + (n == null ? 1 : n); }

let ended = null;
const env = {
  view: { w: 720, h: 1280, dpr: 1, scale: 1 },
  Layout: { top: 150, bottom: 1254, foot: 1154, left: 30, right: 690, w: 660, h: 1104, cx: 360, cy: 700 },
  ctx: proxy(),
  Art: { backdrop: noop, sceneKey: () => "x", scene: noop },
  ArtImages: {},
  HUD: { setScore: noop, setScoreNow: noop, setLeft: noop, setRight: noop, punch: noop },
  Pop: { show: (s, o) => count("pop:" + (o && o.word)), text: noop, clear: noop },
  Notify: { say: (w) => count("say:" + w), learn: (id) => count("learn:" + id) },
  Fx: { burst: noop, ring: noop, shake: noop, flash: noop, freeze: noop },
  ScreenFx: { play: noop, hold: noop, release: noop },
  Sound: { clip: noop, cue: noop, beep: noop, arp: noop, ui: noop },
  Music: { play: noop, start: noop, stop: noop },
  Overlay: { vignette: noop, clear: noop },
  Enter: { begin: () => true, end: noop },
  Lang: { t: (s) => s, code: () => "en" },
  Rand: {
    range: (a, b) => a + rnd() * (b - a),
    int: (a, b) => Math.floor(a + rnd() * (b - a + 1)),
    pick: (a) => a[Math.floor(rnd() * a.length)],
    chance: (p) => rnd() < p
  },
  clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  rgba: () => "#000",
  upper: (s) => String(s).toUpperCase(),
  freeCanvas: () => null,
  Store: { get: (k, d) => d, set: noop, del: noop },
  endRound: (r) => { ended = r; },
  document: { createElement: () => proxy(), getElementById: () => null },
  Cross: { corner: noop, add: noop },
  requestAnimationFrame: noop,
  setTimeout: noop,
  window: { __count: count },
  Icon: { draw: noop }
};

// section 1 + section 6, with a hook before the Game module's return
let code = src.replace(/\n\s*return \{ reset: reset,/, "\n    window.__G = function () { return { state: state, hand: hand, score: score, target: target, wave: wave, ended: ended, balls: balls, pegs: pegs, gates: gates, lastPlayed: lastPlayed, BL: BL, BR: BR, BOARD_TOP: BOARD_TOP, DECK_Y: DECK_Y, mult: mult(), CARDS: CARDS, burnt: burnt, spawnQ: spawnQ, busted: (typeof busted !== 'undefined' ? busted : 0), bustLog: (typeof bustLog !== 'undefined' ? bustLog : []), locked: (typeof lockedSlot !== 'undefined' ? lockedSlot : -1) }; };\n    return { reset: reset,");
if (code === src) throw new Error("hook not injected");
code = code.replace("function bust(p) {", "function bust(p) { window.__count('bust:' + p.type + (p.x < BL + 40 || p.x > BR - 40 ? ':edge' : ':in') + (window.__b && window.__b.frozen > 0 ? ':frozen' : '') + (window.__b && window.__b.r > 12 ? ':big' : ''));");
code = code.replace("function unjam(b) {", "function unjam(b) { window.__b = b;");
const names = Object.keys(env);
const make = new Function(...names, code + "\nreturn { CONFIG: CONFIG, Game: Game };");
const { CONFIG, Game } = make(...names.map((k) => env[k]));

CONFIG.web = { levels: manifest.web.levels };
const BASE = JSON.parse(JSON.stringify(CONFIG.play));
function pathSet(obj, path, v) { const ks = path.split("."); let o = obj; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; }
function arm(n) {
  // reset tunables then lerp web.levels.tune, as packages/webshell/levels.js does
  for (const k in BASE) CONFIG.play[k] = typeof BASE[k] === "object" ? Object.assign({}, BASE[k]) : BASE[k];
  CONFIG.level = n;
  const d = n ? Math.pow((n - 1) / 29, 0.9) : 1, tab = manifest.web.levels.tune;
  for (const k in tab) {
    const r = tab[k]; let v = r[0] + (r[1] - r[0]) * d;
    if (r[0] % 1 === 0 && r[1] % 1 === 0) v = Math.round(v);
    pathSet(CONFIG, k, v);
  }
  Game.applyLevel(n ? d : null);
}

function cardValue(key, G) {
  const def = G.CARDS[key], w = G.wave + 1, last = w === CONFIG.play.waves;
  if (key === "lastCall") return last ? 100 : -1;
  if (def.kind === "meta") return G.lastPlayed ? cardValue(G.lastPlayed, G) - 0.5 : -1;
  if (def.kind === "charm") return 12 - w * 2;
  if (def.kind === "peg") return (key === "echo" || key === "mirror" ? 4 : 9) - w * 1.2 + (def.mult ? 2 : 0);
  return 2 + w * 1.6 + (def.mult ? 1.5 : 0);
}
function choose(G) {
  const opts = [];
  for (let i = 0; i < 5; i++) {
    const s = G.hand[i];
    if (!s.key || s.used || s.lock) continue;
    const def = G.CARDS[s.key];
    if (s.key === "lastCall" && G.wave + 1 !== CONFIG.play.waves) continue;
    if (def.kind === "meta" && !G.lastPlayed) continue;
    opts.push({ i, v: PILOT === "smart" ? cardValue(s.key, G) + rnd() * 1.5 : rnd() });
  }
  if (!opts.length) return null;
  opts.sort((a, b) => b.v - a.v);
  return opts[0].i;
}

function playRound(n, seed) {
  rs = (seed * 2654435761) >>> 0;
  ended = null;
  arm(n);
  Game.reset();
  if (FORCE) { const f = FORCE.split(','), G0 = env.window.__G(); for (let i = 0; i < f.length && i < 5; i++) { G0.hand[i].key = f[i]; G0.hand[i].used = false; } }
  let frames = 0, stall = 0;
  const dt = 1 / 60;
  let lastWave = 0, waveFrames = 0, maxWaveFrames = 0;
  while (!ended && frames < 60 * 600) {
    const G = env.window.__G();
    if (G.wave !== lastWave) { lastWave = G.wave; waveFrames = 0; }
    if (G.state === "drop") { waveFrames++; if (waveFrames > maxWaveFrames) maxWaveFrames = waveFrames; }
    if (G.state === "choose") {
      const i = choose(G);
      if (i == null) { stall++; if (stall > 300) break; }
      else {
        const cx = (720 - (5 * 118 + 4 * 12)) / 2 + i * 130 + 59, cy = G.DECK_Y + 64;
        const bx = PILOT === "smart" ? 360 + (rnd() - 0.5) * 120 : G.BL + 40 + rnd() * (G.BR - G.BL - 80);
        Game.onDown({ x: cx, y: cy });
        Game.onMove({ x: cx, y: cy - 200 });
        Game.onMove({ x: bx, y: G.BOARD_TOP + 200 });
        Game.onUp({ x: bx, y: G.BOARD_TOP + 200 });
      }
    }
    Game.update(dt);
    if (RENDER) Game.render();
    frames++;
  }
  const G = env.window.__G();
  return { score: G.score, target: G.target, done: !!ended, frames, wave: G.wave, state: G.state,
           balls: G.balls.length, maxWaveS: maxWaveFrames / 60, burnt: G.burnt, busted: G.busted };
}

function pct(a, p) { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
console.log("pilot=" + PILOT + " seeds=" + SEEDS);
console.log("lvl  goal   | p10    med    p90    | 0*   1*   2*   3*  | med/goal | stuck longestWave burnt");
for (const n of LEVELS) {
  const sc = []; let st = [0, 0, 0, 0], stuck = 0, goal = 0, longest = 0, burnt = 0, busts = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const r = playRound(n, s + n * 1000);
    goal = r.target;
    if (!r.done) { stuck++; if (VERBOSE) console.log("  STUCK lvl", n, "seed", s, JSON.stringify(r)); continue; }
    sc.push(r.score);
    const k = r.score >= goal * 2.2 ? 3 : r.score >= goal * 1.5 ? 2 : r.score >= goal ? 1 : 0;
    st[k]++;
    if (r.maxWaveS > longest) longest = r.maxWaveS;
    burnt += r.burnt; busts += r.busted;
  }
  const N = sc.length || 1;
  if (args.includes("--json")) console.log("JSON " + JSON.stringify({ n, p10: pct(sc, 0.1), p20: pct(sc, 0.2), p35: pct(sc, 0.35), med: pct(sc, 0.5), p75: pct(sc, 0.75), p90: pct(sc, 0.9) }));
  console.log(String(n).padStart(3) + "  " + String(goal).padStart(6) + " | " +
    [pct(sc, 0.1), pct(sc, 0.5), pct(sc, 0.9)].map((v) => String(v).padStart(6)).join(" ") + " | " +
    st.map((v) => (Math.round(v / N * 100) + "%").padStart(4)).join(" ") + " | " +
    (pct(sc, 0.5) / goal).toFixed(2).padStart(6) + "   | " + stuck + "  " + longest.toFixed(1) + "s  " + (burnt / N).toFixed(1) + "  busts " + (busts / N).toFixed(1));
}
const keys = Object.keys(counters).filter((k) => /Peg busted|say:|bust:/.test(k));
if (keys.length) console.log(keys.map((k) => k + "=" + counters[k]).join("  "));
