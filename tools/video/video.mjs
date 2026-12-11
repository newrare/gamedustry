#!/usr/bin/env node
/*
  tools/video/video.mjs — a game's VIDEOS, from its storyboard to the mp4s
  each platform asks for. docs/VIDEO.md is the plan of record: which video
  goes where, and why it is cut the way it is.

  A game declares its videos in video/<slug>/ and nowhere else:

    video.json   the storyboard — the takes to shoot (a level played, the map
                 visited), the cut each format plays them in, the music
    pilot.js     the game's own player, injected inside its Game module, so a
                 take shows a level played well rather than a blind tapper

  Everything a video SAYS is the game's: the captions are its store lines
  (store.copy in the manifest), the end card's sentence its intro tagline, the
  world names its web.levels bands, the art its painted masters, the music its
  own track, the sounds the samples its round played. One source, so the copy
  desk's checks hold for the video too.

  Usage:
    node tools/video/video.mjs vipera                    # shoot what is missing, render every format
    node tools/video/video.mjs vipera --format square    # one format (trailer, vertical, square)
    node tools/video/video.mjs vipera --lang fr          # one language
    node tools/video/video.mjs vipera --reshoot volcano  # shoot a take again (or --reshoot all)
    node tools/video/video.mjs vipera --shoot            # the takes only
    node tools/video/video.mjs vipera --format short --count 5   # five montages, seeds 1..5
    node tools/video/video.mjs vipera --format long --seed 7     # one montage, seed 7
    node tools/video/video.mjs vipera --format crazygames        # CrazyGames: both previews + the 3 covers
    node tools/video/video.mjs vipera --format crazygames --covers   # the 3 covers alone, in seconds

  Two families of format. The CUTS (trailer, vertical, square) play the
  storyboard's `cut` with the game's words over it. The MONTAGES (short for
  TikTok and Shorts, long for a YouTube gameplay video) say nothing: they are
  cut from `montage.pool` on the music's beat by tools/video/montage.mjs, and
  every seed is another video.

  Out, named by what a file is for (outName below):
    <slug>-trailer-landscape-<lang>.mp4    trailer   (Play, itch, YouTube)
    <slug>-trailer-portrait-<lang>.mp4     vertical  (Shorts, with words)
    <slug>-poki-square.mp4                 square    (Poki's hover preview)
    <slug>-gameplay-portrait-<N>s-<seed>.mp4    short (TikTok, Shorts, no word)
    <slug>-gameplay-landscape-<N>s-<seed>.mp4   long  (YouTube, no word)
    <slug>-crazygames-landscape.mp4        crazy-landscape  (CrazyGames' preview, 16:9)
    <slug>-crazygames-portrait.mp4         crazy-portrait   (CrazyGames' preview, 2:3)
    <slug>-crazygames-cover-<shape>.png    the three covers CrazyGames asks for
  and the takes under
  dist/video/<slug>/takes/ (kept between runs: a take is minutes of Chrome).
*/

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { shootTake } from "./shoot.mjs";
import { compose, FORMATS } from "./compose.mjs";
import { montage } from "./montage.mjs";
import { qr } from "./qr.mjs";

var ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
var argv = process.argv.slice(2);
function opt(name) { var i = argv.indexOf("--" + name); return i >= 0 ? argv[i + 1] : null; }
var slug = argv.find(function (a, i) { return !a.startsWith("--") && !/^--(format|lang|reshoot|seed|count)$/.test(argv[i - 1] || ""); });

var boardFile = slug && path.join(ROOT, "video", slug, "video.json");
if (!slug || !fs.existsSync(boardFile)) {
  console.error("usage: node tools/video/video.mjs <slug> [--format trailer|vertical|square] [--lang en|fr] [--reshoot id|all] [--shoot] [--check]");
  console.error("games with a storyboard: " + (fs.existsSync(path.join(ROOT, "video")) ? fs.readdirSync(path.join(ROOT, "video")).join(" ") : "none"));
  process.exit(1);
}

var board = JSON.parse(fs.readFileSync(boardFile, "utf8"));
var manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "games", slug, "manifest.json"), "utf8"));
var web = manifest.web || {};
var OUT = path.join(ROOT, "dist", "video", slug);

/* --- the game's words ------------------------------------------------- */

/* The shell's own words for a world and a level (packages/front-casual/
   core.js `world`, packages/webshell/levels.js `level`). */
var CHROME = { en: { world: "World", level: "Level" }, fr: { world: "Monde", level: "Stage" } };

function tagline(lang) {
  if (lang !== "en" && web.copy && web.copy[lang] && web.copy[lang].tagline) return web.copy[lang].tagline;
  var src = fs.readFileSync(path.join(ROOT, "games", slug, "game.js"), "utf8");
  var m = /\btagline:\s*("(?:[^"\\]|\\.)*")/.exec(src);
  return m ? JSON.parse(m[1]) : "";
}
function words(lang) {
  var lines = (((manifest.store || {}).copy || {})[lang] || {}).lines || [];
  return { captions: lines, chrome: CHROME[lang] || CHROME.en, tagline: tagline(lang) };
}
/* A game that names no band (triverse, slipdeck) shows the shell's own names
   (packages/webshell/levels.js, T.bands): the video says what the game says. */
var SHELL_BANDS = {
  en: ["Warm-up", "Pressure", "Squeeze", "Overdrive", "Meltdown"],
  fr: ["Échauffement", "Pression", "Étau", "Surrégime", "Fusion"]
};
function bandOf(level, lang) {
  var b = web.levels && web.levels.bands;
  if (!b || !level) return null;
  var i = 0;
  // no split named (echomaze): the five even bands every other game declares
  (b.from || [1, 7, 13, 19, 25]).forEach(function (f, k) { if (level >= f) i = k; });
  var list = b[lang] || b.en || SHELL_BANDS[lang] || SHELL_BANDS.en;
  return { index: i, name: list[Math.min(i, list.length - 1)] };
}

/* --- the game's look --------------------------------------------------- */

function luminance(hex) {
  var n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255;
}
var accent = (manifest.theme && manifest.theme.accent) || "#ffd43b";
var theme = { accent: accent, accent2: (manifest.theme && manifest.theme.accent2) || accent,
              ink: luminance(accent) > 0.55 ? "#08120c" : "#ffffff" };
var fonts = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/motor/font/fonts.json"), "utf8"));
var face = fonts[web.font] || fonts.baloo2;
var font = path.join(ROOT, "assets/motor/font", face.file);

function master(name) {
  var dir = path.join(ROOT, "assets/image/master"), p = path.join(dir, slug + "-" + name + ".png");
  if (fs.existsSync(p)) return p;
  // a game painted one scene per band (radiam, echomaze) has no plain one: the first band's
  var band = fs.readdirSync(dir).filter(function (f) { return f.indexOf(slug + "-" + name + "-") === 0 && f.endsWith(".png"); }).sort()[0];
  if (band) return path.join(dir, band);
  throw new Error("missing painted art: " + path.relative(ROOT, p));
}
var art = {
  title: master("title"), desk: master("background-desk"), phone: master("background-phone"),
  character: master("character-happy"), studio: path.join(ROOT, "assets/image/brand/newrare.webp")
};
/* The bed: a `file` the storyboard names (a path from the repo root) wins;
   else the game's `web.music` — a file name, or, for a game with one track
   per band (chainring), an object of them whose `music` key is the default. */
function musicFile(file) {
  if (file) return path.resolve(ROOT, file);
  var name = web.music || slug + ".mp3";
  if (typeof name === "object") name = name.music || Object.keys(name).map(function (k) { return name[k]; })[0];
  var a = path.join(ROOT, "assets/audio/music", name), b = path.join(ROOT, "assets/audio/music/embed", name);
  return fs.existsSync(a) ? a : b;
}
var sting = path.join(ROOT, "assets/audio/kit/win-default-1.mp3");

/* The links the end card shows as QR codes (`cta` in the storyboard, in
   order): read where the repo already writes them, never typed here.
   `play` is the game's Play listing, once its manifest names an appId. */
function links() {
  return (board.cta || []).map(function (k) {
    var url = null, label = null, m;
    if (k === "site") {
      m = /const SITE_URL = \(process\.env\.SITE_URL \|\| '([^']+)'\)/.exec(fs.readFileSync(path.join(ROOT, "tools/build/build-site.mjs"), "utf8"));
      url = m && m[1];
    } else if (k === "discord") {
      m = /https:\/\/discord\.gg\/[A-Za-z0-9]+/.exec(fs.readFileSync(path.join(ROOT, "site/index.html"), "utf8"));
      url = m && m[0]; label = "Discord";
    } else if (k === "play") {
      var id = manifest.android && manifest.android.appId;
      url = id && "https://play.google.com/store/apps/details?id=" + id; label = "Google Play";
    }
    if (!url) throw new Error("cta: no link found for " + k);
    /* the site's code wears the studio mark in its middle, the Discord's the
       Discord logo: a logo hides modules, so those two are encoded at level H */
    var logo = k === "site" ? "studio" : k === "discord" ? "discord" : null;
    return { key: k, url: url, label: label || url.replace(/^https?:\/\//, ""), logo: logo,
             modules: qr(url, logo ? "H" : "M").modules };
  });
}
var cta = links();
/* the site's address, which every video with words carries from its first
   frame to its last */
var siteUrl = (/const SITE_URL = \(process\.env\.SITE_URL \|\| '([^']+)'\)/.exec(
  fs.readFileSync(path.join(ROOT, "tools/build/build-site.mjs"), "utf8")) || [])[1];
if (!siteUrl) throw new Error("no SITE_URL in tools/build/build-site.mjs");
var siteLabel = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

/* --- the takes ---------------------------------------------------------- */

var pilotSrc = path.join(ROOT, "video", slug, "pilot.js");
var pilot = fs.existsSync(pilotSrc) ? {
  anchor: board.pilotAnchor || "return { reset: reset, update: update, render: render,",
  js: fs.readFileSync(pilotSrc, "utf8")
} : null;

/* A map take starts from a board already climbed: `progress` levels cleared,
   the stars of `stars` repeated over them. */
function storageOf(take) {
  if (!take.progress) return take.storage || {};
  var l = {}, stars = take.stars || [3, 3, 2, 3, 3, 1];
  for (var n = 1; n <= take.progress; n++) l[n] = { s: stars[(n - 1) % stars.length], b: 0, p: 1, r: 900 + n * 160 };
  var st = {};
  st["prog:" + slug] = { v: 1, l: l, lp: take.progress, t: 1 };
  return Object.assign(st, take.storage || {});
}

function hashOf(take) {
  // the shooter is part of a take: a change to how it films is a new take
  var shooter = fs.readFileSync(path.join(ROOT, "tools/video/shoot.mjs"), "utf8");
  return crypto.createHash("sha1").update(JSON.stringify(take) + (pilot ? pilot.js : "") + shooter).digest("hex").slice(0, 12);
}

var built = false;
function build() {
  if (built) return;
  console.log("  building the web build of " + slug);
  var r = spawnSync(process.execPath, ["tools/build/build.mjs", "--target=web", "--dest=itch", "--game=" + slug],
    { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
  if (r.status !== 0) throw new Error("the web build failed");
  built = true;
}

async function takeOf(id, lang, reshoot) {
  var spec = Object.assign({ id: id }, board.takes[id]);
  spec.storage = storageOf(spec);
  var dir = path.join(OUT, "takes", id + "-" + lang), meta = path.join(dir, "take.json"), h = hashOf(spec);
  if (!reshoot && fs.existsSync(meta)) {
    var m = JSON.parse(fs.readFileSync(meta, "utf8"));
    if (m.hash === h) return Object.assign(m, { dir: dir });
  }
  build();
  var seeds = spec.seeds || [1], best = null;
  for (var i = 0; i < seeds.length; i++) {
    console.log("  shooting " + id + " (" + lang + ", seed " + seeds[i] + ")");
    var tmp = dir + ".try";
    var got = await shootTake({ build: path.join(ROOT, "dist/itch", slug, "index.html"), dir: tmp, take: spec,
                                lang: lang, seed: seeds[i], fps: board.fps || 60, pilot: pilot });
    var ok = !spec.level || !got.report || got.report.ok;
    if (got.report) console.log("    " + JSON.stringify(got.report));
    var better = !best || (ok && !best.ok) || (ok === best.ok && got.report && best.meta.report && got.report.score > best.meta.report.score);
    if (better) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.renameSync(tmp, dir);
      best = { ok: ok, meta: got };
    } else fs.rmSync(tmp, { recursive: true, force: true });
    if (ok) break;
  }
  if (!best.ok) console.warn("  ! " + id + ": no seed played clean, kept the best one");
  best.meta.hash = h;
  best.meta.band = bandOf(spec.level, lang);
  fs.writeFileSync(meta, JSON.stringify(best.meta) + "\n");
  return Object.assign(best.meta, { dir: dir });
}

/* What a file is for, in its name: the platform's shape and the words it
   carries, never an internal format key. */
function outName(fmt, key, seconds) {
  if (fmt === "trailer") return slug + "-trailer-landscape-" + key + ".mp4";
  if (fmt === "vertical") return slug + "-trailer-portrait-" + key + ".mp4";
  if (fmt === "square") return slug + "-poki-square.mp4";
  if (fmt === "short") return slug + "-gameplay-portrait-" + seconds + "s-" + key + ".mp4";
  if (fmt === "long") return slug + "-gameplay-landscape-" + seconds + "s-" + key + ".mp4";
  if (fmt === "crazy-landscape") return slug + "-crazygames-landscape.mp4";
  if (fmt === "crazy-portrait") return slug + "-crazygames-portrait.mp4";
  return slug + "-" + fmt + "-" + key + ".mp4";
}

/* CrazyGames' preview: 15-20 s of the montage's grammar, silent, no word, no
   card of links (the portal refuses store and social icons on it), opening
   and closing on the cover — `crazygames` in the storyboard may retune it. */
var PREVIEW = Object.assign({ seconds: 16, artIn: 1.2, artOut: 1.0, seed: 1 }, board.crazygames || {});
function coverName(fmt) { return slug + "-crazygames-cover-" + fmt.replace("crazy-", "") + ".png"; }

/* --- run ---------------------------------------------------------------- */

/* `crazygames` is the portal's whole set: the two previews and the covers */
var formats = opt("format") ? opt("format").split(",") : Object.keys(board.formats || FORMATS);
formats = formats.flatMap(function (f) { return f === "crazygames" ? ["crazy-landscape", "crazy-portrait", "crazy-square"] : [f]; });
var langArg = opt("lang");
var reshoot = opt("reshoot");
var only = argv.indexOf("--shoot") >= 0;
var check = argv.indexOf("--check") >= 0;          // the layout check alone, nothing encoded
var coversOnly = argv.indexOf("--covers") >= 0;    // CrazyGames: the covers alone, no video encoded

for (var fmt of formats) {
  if (!FORMATS[fmt]) throw new Error("unknown format " + fmt);
  if (FORMATS[fmt].coverOnly) { await coverOnly(fmt); continue; }
  if (FORMATS[fmt].montage) { await montages(fmt); continue; }
  var langs = langArg ? [langArg] : ((board.formats && board.formats[fmt] && board.formats[fmt].langs) || ["en", "fr"]);
  for (var lang of langs) {
    var cut = fmt === "square" ? board.square.cut : board.cut;
    var ids = Array.from(new Set(cut.map(function (c) { return c.take; })));
    var takes = {};
    for (var id of ids) takes[id] = await takeOf(id, lang, reshoot === "all" || (reshoot || "").split(",").indexOf(id) >= 0);
    // a take shot again keeps its old band name: always read it from the manifest
    ids.forEach(function (id) { takes[id].band = bandOf(takes[id].level, lang); });
    if (only) continue;
    var out = path.join(OUT, outName(fmt, lang));
    console.log("  composing " + path.relative(ROOT, out));
    var r = await compose({
      format: fmt, lang: lang, fps: board.fps || 60, board: board, takes: takes, words: words(lang),
      theme: theme, font: font, fontWeight: face.heavy || 800, art: art,
      music: Object.assign({}, board.music, { file: musicFile(board.music && board.music.file) }), sting: sting, cta: fmt === "square" ? [] : cta, site: siteLabel,
      work: path.join(OUT, "work"), out: out, check: check
    });
    if (check) { console.log("  " + fmt + " " + lang + ": layout clean (no art on a word, no word out of its box)"); continue; }
    var size = fs.statSync(r.out).size;
    console.log("  wrote " + path.relative(ROOT, r.out) + "  " + r.duration.toFixed(1) + " s, " + (size / 1048576).toFixed(1) + " MB");
  }
}
fs.rmSync(path.join(OUT, "work"), { recursive: true, force: true });

async function coverOnly(fmt) {
  var lang = langArg || "en";
  var r = await compose({
    format: fmt, lang: lang, fps: board.fps || 60, board: board, scenes: [], takes: {}, words: words(lang),
    theme: theme, font: font, fontWeight: face.heavy || 800, art: art, music: {}, cta: [], site: null,
    work: path.join(OUT, "work"), out: null, cover: path.join(OUT, coverName(fmt)), check: check
  });
  if (!check) console.log("  wrote " + path.relative(ROOT, r.cover));
}

/* The montages: one video per seed, no word, the takes of `montage.pool`. */
async function montages(fmt) {
  var M = board.montage, lang = langArg || M.lang || "en", preview = FORMATS[fmt].preview;
  if (preview) M = Object.assign({}, M, { [fmt]: { seconds: PREVIEW.seconds } });
  var seeds = opt("seed") ? [+opt("seed")] : preview ? [PREVIEW.seed]
    : Array.from({ length: +(opt("count") || 1) }, function (_, i) { return i + 1; });
  var ids = M.pool.concat(M.map && !preview ? [M.map] : []), takes = {};
  for (var id of ids) takes[id] = await takeOf(id, lang, reshoot === "all" || (reshoot || "").split(",").indexOf(id) >= 0);
  if (only) return;
  for (var seed of seeds) {
    // `seconds` is the montage's play, the end card comes on top: beats on the track's grid
    var beats = M[fmt].seconds ? Math.round(M[fmt].seconds * (M.bpm || 120) / 60 / 2) * 2 : M[fmt].beats;
    // the preview is gameplay only: no level map in it
    var scenes = montage({ takes: takes, pool: M.pool, map: preview ? null : M.map, seed: seed, beats: beats, bpm: M.bpm,
                           kind: preview ? "short" : fmt });
    var total = beats * 60 / (M.bpm || 120) + (preview ? PREVIEW.artIn + PREVIEW.artOut : cta.length ? (M.endCard || 3) : 0);
    var music = Object.assign({}, board.music, M.music || {});
    music.file = musicFile(music.file);
    if (M.sections) music.from = M.sections[(seed - 1) % M.sections.length];
    var out = path.join(OUT, outName(fmt, seed, Math.round(total)));
    if (preview && (total < 15 || total > 20)) throw new Error(fmt + ": " + total.toFixed(1) + " s, CrazyGames asks for 15 to 20 s (crazygames.seconds)");
    console.log("  composing " + path.relative(ROOT, out) + " (" + scenes.length + " shots, music from " + music.from + " s)");
    var r = await compose({
      format: fmt, lang: lang, fps: board.fps || 60, board: board, scenes: scenes, takes: takes, words: words(lang),
      theme: theme, font: font, fontWeight: face.heavy || 800, art: art, music: music,
      sting: !preview && cta.length ? sting : null, cta: preview ? [] : cta, site: preview ? null : siteLabel,
      preview: preview ? PREVIEW : null, cover: preview ? path.join(OUT, coverName(fmt)) : null, coversOnly: coversOnly,
      work: path.join(OUT, "work"), out: out, check: check
    });
    if (preview && !check) console.log("  wrote " + path.relative(ROOT, path.join(OUT, coverName(fmt))));
    if (check) { console.log("  " + fmt + " " + seed + ": layout clean"); continue; }
    if (coversOnly) continue;
    console.log("  wrote " + path.relative(ROOT, r.out) + "  " + r.duration.toFixed(1) + " s, " + (fs.statSync(r.out).size / 1048576).toFixed(1) + " MB");
  }
}
