#!/usr/bin/env node
// ---------------------------------------------------------------------------
// cut-bricks.mjs — take a painted sheet of bricks apart for lab/forge-tower.html
//
//   node lab/forge-tower/cut-bricks.mjs <sheet.png> <slug>
//
// The sheet is four rows of bricks on a transparent ground, top to bottom:
// rough, cut, polished, slippery. Every brick becomes
// lab/forge-tower/<slug>/NN.png (its own pixels only, 440 px wide at most) and
// one entry of lab/forge-tower/<slug>/bricks.js with the polygon the physics
// collides with: the convex hull of its opaque pixels, thinned to ten
// vertices — or, for a polished brick, the rectangle of its bounding box, so
// that "flat" is exact whatever the brush did.
//
// A lab one-off: it needs ffmpeg and ffprobe on the PATH and nothing else. It
// writes PNGs; to-webp.mjs then turns the folder's PNGs into WebP.
// ---------------------------------------------------------------------------
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [sheet, slug] = process.argv.slice(2);
if (!sheet || !slug) { console.error("usage: cut-bricks.mjs <sheet.png> <slug>"); process.exit(1); }

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, slug);
const TIERS = ["rough", "cut", "polished", "slippery"];
const SOLID = 128;          // alpha a pixel needs to count as the brick
const MAX_W = 440;          // px a cut is scaled down to
const MAX_VERTS = 10;

function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) { console.error(String(r.stderr)); process.exit(1); }
  return r.stdout;
}

const size = String(run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries",
  "stream=width,height", "-of", "csv=p=0", sheet])).trim().split(",").map(Number);
const W = size[0], H = size[1];
const px = run("ffmpeg", ["-v", "error", "-i", sheet, "-f", "rawvideo", "-pix_fmt", "rgba", "-"]);
if (px.length !== W * H * 4) { console.error("unexpected raw size"); process.exit(1); }

// ---- the bricks: the connected blobs of solid pixels ------------------------
const label = new Int32Array(W * H);
const blobs = [];
const stack = [];
for (let start = 0; start < W * H; start++) {
  if (label[start] || px[start * 4 + 3] < SOLID) continue;
  const id = blobs.length + 1;
  const b = { id, n: 0, x0: W, y0: H, x1: 0, y1: 0, sy: 0 };
  label[start] = id; stack.push(start);
  while (stack.length) {
    const p = stack.pop(), x = p % W, y = (p - x) / W;
    b.n++; b.sy += y;
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx;
      if (!label[q] && px[q * 4 + 3] >= SOLID) { label[q] = id; stack.push(q); }
    }
  }
  blobs.push(b);
}
const bricks = blobs.filter((b) => b.n > W * H * 0.002);
if (!bricks.length) { console.error("no brick found: is the ground transparent?"); process.exit(1); }

// ---- the rows: a new one where the centres jump by more than half a brick ---
bricks.forEach((b) => { b.cy = b.sy / b.n; b.h = b.y1 - b.y0 + 1; b.w = b.x1 - b.x0 + 1; });
bricks.sort((a, b) => a.cy - b.cy);
const medH = bricks.map((b) => b.h).sort((a, b) => a - b)[bricks.length >> 1];
const rows = [];
bricks.forEach((b, i) => {
  if (!i || b.cy - bricks[i - 1].cy > medH * 0.5) rows.push([]);
  rows[rows.length - 1].push(b);
});
rows.forEach((r) => r.sort((a, b) => a.x0 - b.x0));
if (rows.length !== TIERS.length) {
  console.warn("! " + rows.length + " rows found, " + TIERS.length + " expected: the tiers below may be off");
}

// ---- geometry ----------------------------------------------------------------
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  lo.pop(); up.pop();
  return lo.concat(up);
}
// Drop, one at a time, the vertex whose loss costs the least area.
function thin(poly, max) {
  poly = poly.slice();
  while (poly.length > max) {
    let best = 0, cost = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[(i + poly.length - 1) % poly.length], b = poly[i], c = poly[(i + 1) % poly.length];
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      if (area < cost) { cost = area; best = i; }
    }
    poly.splice(best, 1);
  }
  return poly;
}

// ---- one file and one entry a brick -------------------------------------------
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (/^\d\d\.png$/.test(f)) unlinkSync(join(OUT, f));

const entries = [];
let n = 0;
rows.forEach((row, ri) => {
  const tier = TIERS[Math.min(ri, TIERS.length - 1)];
  row.forEach((b) => {
    n++;
    const pad = 3;
    const x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad);
    const x1 = Math.min(W - 1, b.x1 + pad), y1 = Math.min(H - 1, b.y1 + pad);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    // the brick's own pixels: a soft edge is kept where it touches the blob
    const raw = Buffer.alloc(cw * ch * 4);
    const edge = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const p = y * W + x, o = ((y - y0) * cw + (x - x0)) * 4;
      let mine = label[p] === b.id;
      if (!mine && px[p * 4 + 3] > 0) {
        for (let dy = -2; dy <= 2 && !mine; dy++) for (let dx = -2; dx <= 2 && !mine; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && label[ny * W + nx] === b.id) mine = true;
        }
      }
      if (!mine) continue;
      raw[o] = px[p * 4]; raw[o + 1] = px[p * 4 + 1]; raw[o + 2] = px[p * 4 + 2]; raw[o + 3] = px[p * 4 + 3];
      if (label[p] === b.id) {
        const l = x > 0 && label[p - 1] === b.id, r = x < W - 1 && label[p + 1] === b.id;
        const u = y > 0 && label[p - W] === b.id, d = y < H - 1 && label[p + W] === b.id;
        if (!(l && r && u && d)) edge.push([x - x0, y - y0]);
      }
    }
    const k = Math.min(1, MAX_W / cw);
    const ow = Math.round(cw * k), oh = Math.round(ch * k);
    const name = String(n).padStart(2, "0") + ".png";
    run("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", cw + "x" + ch, "-i", "-",
      "-vf", "scale=" + ow + ":" + oh + ":flags=lanczos", "-frames:v", "1", join(OUT, name)], raw);
    let poly;
    if (tier === "polished") {
      const a = b.x0 - x0 + 1, c = b.y0 - y0 + 1, d = b.x1 - x0, e = b.y1 - y0;
      poly = [[a, c], [d, c], [d, e], [a, e]];
    } else {
      poly = thin(hull(edge), MAX_VERTS);
    }
    entries.push({
      file: name, tier, w: ow, h: oh,
      hull: poly.map((p) => [Math.round(p[0] * k * 10) / 10, Math.round(p[1] * k * 10) / 10])
    });
  });
});

writeFileSync(join(OUT, "bricks.js"),
  "// Generated by lab/forge-tower/cut-bricks.mjs from a painted sheet — do not edit.\n" +
  "window.FORGE_BRICKS = window.FORGE_BRICKS || {};\n" +
  "window.FORGE_BRICKS[" + JSON.stringify(slug) + "] = " + JSON.stringify(entries) + ";\n");

console.log(slug + ": " + n + " bricks in " + rows.length + " rows — " +
  rows.map((r, i) => (TIERS[i] || "?") + " " + r.length).join(", "));
