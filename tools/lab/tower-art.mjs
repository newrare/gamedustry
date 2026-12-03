#!/usr/bin/env node
/**
 * tools/lab/tower-art.mjs — publish a game's TOWER art out of the lab.
 *
 *   node tools/lab/tower-art.mjs triverse
 *
 * The tower (packages/webshell/tower.js) is drawn with four kinds of picture,
 * all painted from the side: sixteen bricks, the plinth they are stacked on,
 * the forge that makes them and the background behind. They are tried and cut
 * in the lab (lab/forge-tower.html, and the cut-*.mjs beside it), which no
 * build may read. This copies one game's set to where the builder looks:
 *
 *   assets/image/tower/<slug>/brick-NN.webp, plinth.webp, forge.webp, bg.webp
 *   assets/image/tower/<slug>/tower.json     what each picture measures: a
 *                                            brick's tier and the polygon the
 *                                            physics collides with, the plinth's
 *                                            flat top, the forge's mouth, the
 *                                            colour the background ends on
 *
 * Committed, like assets/image/embed/: the build never cuts or encodes. A game
 * ships the tower as soon as its set is published here: the art is the
 * declaration, and the manifest writes nothing (tools/build/build.mjs,
 * resolveTower and towerArtJs).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const slug = process.argv[2];
if (!slug) { console.error("usage: tower-art.mjs <slug>"); process.exit(1); }
const SRC = path.join(ROOT, "lab/forge-tower", slug);
const OUT = path.join(ROOT, "assets/image/tower", slug);

/* a lab data file is one assignment: read back what stands after its last "=" */
function data(file) {
  const p = path.join(SRC, file);
  if (!fs.existsSync(p)) throw new Error("lab/forge-tower/" + slug + "/" + file + " is missing: cut it first");
  const s = fs.readFileSync(p, "utf8");
  return JSON.parse(s.slice(s.lastIndexOf("] = ") + 4).replace(/;\s*$/, ""));
}
function copy(from, to) {
  const p = path.join(SRC, from);
  if (!fs.existsSync(p)) throw new Error("lab/forge-tower/" + slug + "/" + from + " is missing (to-webp.mjs writes it)");
  fs.copyFileSync(p, path.join(OUT, to));
}

const bricks = data("bricks.js"), plinth = data("plinth.js"), bg = data("bg.js"), forge = data("forge.js");
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.(webp|json)$/.test(f)) fs.unlinkSync(path.join(OUT, f));

const geo = { bricks: [] };
bricks.forEach((b, i) => {
  const file = "brick-" + String(i + 1).padStart(2, "0") + ".webp";
  copy(b.file, file);
  geo.bricks.push({ file, tier: b.tier, w: b.w, h: b.h, hull: b.hull });
});
copy(plinth.file, "plinth.webp"); geo.plinth = { file: "plinth.webp", w: plinth.w, h: plinth.h, top: plinth.top, x0: plinth.x0, x1: plinth.x1 };
copy(forge.file, "forge.webp");   geo.forge = { file: "forge.webp", w: forge.w, h: forge.h, mouth: forge.mouth, hopper: forge.hopper };
copy(bg.file, "bg.webp");         geo.bg = { file: "bg.webp", w: bg.w, h: bg.h, top: bg.top };
fs.writeFileSync(path.join(OUT, "tower.json"), JSON.stringify(geo) + "\n");

const size = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(slug + ": " + bricks.length + " bricks, plinth, forge and background -> assets/image/tower/" + slug + "/ (" + Math.round(size / 1024) + " KB)");
