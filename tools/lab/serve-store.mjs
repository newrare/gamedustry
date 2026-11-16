#!/usr/bin/env node
/*
  serve-store — the store card composer, with a disk under it.

    node tools/lab/serve-store.mjs
    node tools/lab/serve-store.mjs --port=4000
    make lab                           → http://localhost:8095/store/

  lab/store-card.html is a lab page like any other and opens over file:// just
  fine, but two things it now has to do are impossible from there: LIST what a
  game owns (a directory cannot be read from a file:// page — the old card
  probed 40 URLs per object sheet and still saw only what it guessed), and
  WRITE the image it composed (a canvas that drew a file:// image is tainted,
  so toDataURL throws before anything can be saved).

  So this is the smallest server that fixes both, and nothing else:

    GET  /                    the composer
    GET  /assets/…            the real assets, by path
    GET  /api/catalogue       every game: copy, typeface, accent, and the
                              screens / art / decor / object cuts it owns
    GET  /api/next            the names the next save would take
    PUT  /api/preset          save (or delete) one composition — or the same
                              one under several keys at once ({ keys, comp })
    POST /api/save            write the composed image into assets/image/google/<lang>/ or assets/image/itch/

  It builds nothing and watches nothing: the pictures are already on disk, and
  what the page composes is what the page can draw. Everything it writes lands
  in assets/image/<store>/<lang>/ (the listing images) or lab/store-presets.json (the
  layouts), the same two places shoot-store.mjs reads.
*/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain, portArg, listen, json, notFound, readBody, sendFile } from '../lib/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const GAMES_DIR = path.join(ROOT, 'games');
const ART_DIR = path.join(ROOT, 'assets', 'image', 'embed');
const SCREEN_DIR = path.join(ROOT, 'assets', 'image', 'screen');
const OBJECT_DIR = path.join(ROOT, 'assets', 'image', 'object');
const STORE_DIR = path.join(ROOT, 'assets', 'image');
const PRESETS = path.join(ROOT, 'lab', 'store-presets.json');


// ── what a game owns ───────────────────────────────────────────────────────
/* Everything here is read off the disk rather than declared: a listing image
   is made of the files a game already has, so the palette IS the directory. */

function ls(dir) {
  try { return fs.readdirSync(dir).sort(); } catch { return []; }
}

function manifestOf(slug) {
  try {
    return JSON.parse(fs.readFileSync(path.join(GAMES_DIR, slug, 'manifest.json'), 'utf8'));
  } catch { return null; }
}

/* The punchlines, resolved exactly the way shoot-store.mjs resolves them:
   store.copy.<lang>.lines first, the game's own tags as the fallback, English
   as the fallback for a language that has neither. One reader, one answer. */
function linesOf(m, lang) {
  const store = (m.store && m.store.copy && m.store.copy[lang]) || {};
  const raw = store.lines
    || (m.copy && m.copy[lang] && m.copy[lang].tags)
    || (m.copy && m.copy.en && m.copy.en.tags)
    || [];
  return raw.slice(0, 8)
    .map((l) => (typeof l === 'string' ? { line: l, kicker: '' } : { line: l.line || '', kicker: l.kicker || '' }))
    .filter((l) => l.line);
}

function catalogue() {
  const art = ls(ART_DIR);
  const screens = ls(SCREEN_DIR);
  const objects = ls(OBJECT_DIR);
  const games = {};

  for (const slug of ls(GAMES_DIR)) {
    const m = manifestOf(slug);
    if (!m) continue;

    /* The object cuts are grouped by the sheet they came out of
       (assets/image/object/<slug>-<sheet>-NN.png), because "a gear" and "a ball" are
       two palettes to the eye and one directory to the disk. */
    const cuts = {};
    for (const f of objects) {
      const mm = f.match(new RegExp('^' + slug + '-(.+)-(\\d+)\\.png$'));
      if (mm) (cuts[mm[1]] = cuts[mm[1]] || []).push(f);
    }

    games[slug] = {
      slug,
      title: m.title || slug,
      font: (m.web && m.web.font) || 'exo2',
      accent: (m.theme && m.theme.accent) || '#4dff9b',
      accent2: (m.theme && m.theme.accent2) || (m.theme && m.theme.accent) || '#4dff9b',
      copy: { en: linesOf(m, 'en'), fr: linesOf(m, 'fr') },
      screens: screens
        .filter((f) => f.startsWith(slug + '-') && f.endsWith('.jpg'))
        .map((f) => f.slice(slug.length + 1, -4))
        .filter((n) => /^\d+$/.test(n)),
      art: art
        .filter((f) => f.startsWith(slug + '-') && f.endsWith('.webp'))
        .map((f) => f.slice(slug.length + 1, -5)),
      cuts
    };
  }

  let fonts = {};
  try { fonts = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'motor', 'font', 'fonts.json'), 'utf8')); } catch {}
  delete fonts._;

  return { games, fonts, presets: readPresets() };
}

// ── the layouts ────────────────────────────────────────────────────────────
/* One file, `lab/store-presets.json`, keyed `<slug>/<format>` plus the
   `__template/<format>` entries the composer duplicates from. It is a lab
   file: hand-editable, committed, and read by tools/lab/shoot-store.mjs so a
   composition made here is what the batch shoot prints. */

function readPresets() {
  try { return JSON.parse(fs.readFileSync(PRESETS, 'utf8')); } catch { return { version: 1, presets: {} }; }
}

function writePreset(keys, comp) {
  const db = readPresets();
  db.version = 1;
  db.presets = db.presets || {};
  for (const key of [].concat(keys)) {
    if (comp === null) delete db.presets[key];
    else db.presets[key] = comp;
  }
  fs.writeFileSync(PRESETS, JSON.stringify(db, null, 2) + '\n');
  return Object.keys(db.presets).length;
}

// ── the names ──────────────────────────────────────────────────────────────
/* The page names nothing. A listing image is a numbered slot of a store
   gallery, so the name is worked out from what is already on disk and the next
   free numbers are handed out — never a name typed into a box, and never a
   file replaced.

   Three things it has to get right:
     · BOTH LANGUAGES SHARE THE NUMBER. en/<slug>-05.jpg and fr/<slug>-05.jpg
       have to be the same composition, so a number taken in either folder is
       taken in both. itch has no language folder: its images carry no text,
       so assets/image/itch/ holds one of each.
     · A `multi` IS ALLOCATED IN ONE GO — three consecutive numbers, because
       the three panels are one picture cut at the seams and the gallery sorts
       them by that number.
     · THE ITCH COVER AND THE FEATURE GRAPHIC ARE NOT A GALLERY. Each keeps
       its bare `<slug>-itch` / `<slug>-feature` while that is free, and is
       numbered after it.

   It only reads: asking twice changes nothing, which is what lets the page
   show the next name while a card is being composed. */
/* Where a store's images live: google keeps one folder per language, itch
   one folder for both. */
function storeDirs(store) {
  return store === 'itch' ? [path.join(STORE_DIR, 'itch')]
    : ['en', 'fr'].map((lang) => path.join(STORE_DIR, store, lang));
}

function nextNames(slug, format, count) {
  const store = format === 'itch' ? 'itch' : 'google';
  const taken = new Set();
  for (const dir of storeDirs(store)) {
    for (const f of ls(dir)) taken.add(f.replace(/\.(jpe?g|png)$/i, ''));
  }

  const names = [];
  if (format === 'itch' || format === 'feature') {
    for (let i = 0; names.length < count && i < 1000; i++) {
      const n = i === 0 ? `${slug}-${format}` : `${slug}-${format}-${String(i + 1).padStart(2, '0')}`;
      if (!taken.has(n)) names.push(n);
    }
    return { store, names };
  }

  /* Past the highest number, not into the first hole: a gallery reads in the
     order it was shot, and refilling the gap left by a deleted slot would put
     a new picture in the middle of an old set. */
  const prefix = format === 'desk' ? `${slug}-desk-` : `${slug}-`;
  const re = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)$');
  let max = 0;
  for (const n of taken) {
    const m = n.match(re);
    if (m) max = Math.max(max, Number(m[1]));
  }
  for (let i = 0; i < count; i++) names.push(prefix + String(max + 1 + i).padStart(2, '0'));
  return { store, names };
}

// ── serving ────────────────────────────────────────────────────────────────

/* A save writes one file and only under assets/image/<store>/<lang>/. The name
   is the one /api/next handed out, but it still arrives over HTTP, so it is
   scrubbed to the shape the store images already have rather than trusted. The
   name is also what picks the destination — an `-itch` is the itch cover,
   everything else is cut to Play's specs — which is the same rule
   tools/lab/shoot-store.mjs applies. */
function safeName(name) {
  return String(name || '').trim().replace(/\.(png|jpe?g)$/i, '').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
}

function safeSlug(slug) {
  return /^[a-z0-9-]{1,40}$/.test(String(slug || '')) ? String(slug) : '';
}

export async function handle(req, res, p, url) {
  if (p === '/api/catalogue') return json(res, 200, catalogue());

  if (p === '/api/next') {
    const slug = safeSlug(url.searchParams.get('slug'));
    if (!slug) return json(res, 400, { error: 'bad slug' });
    const asked = url.searchParams.get('format');
    const format = ['phone', 'desk', 'itch', 'feature', 'multi'].includes(asked) ? asked : 'phone';
    const count = Math.max(1, Math.min(8, Number(url.searchParams.get('count')) || 1));
    return json(res, 200, nextNames(slug, format, count));
  }

  if (p === '/api/preset' && req.method === 'PUT') {
    const b = JSON.parse(await readBody(req, 64 * 1024 * 1024));
    /* `keys` writes one composition under every key in ONE pass over the file
       — the composer's "Apply to all games": a PUT a game would race the
       read-modify-write of the next. */
    const keys = Array.isArray(b.keys) ? b.keys : [b.key];
    if (!keys.length || !keys.every((k) => k && /^[\w.-]+\/[\w-]+$/.test(k))) return json(res, 400, { error: 'bad key' });
    const n = writePreset(keys, b.comp === null ? null : b.comp);
    console.log(`  layout  ${b.comp === null ? 'removed' : 'saved'}  ${keys.length > 1 ? keys.length + ' games, ' + keys[0].split('/')[1] : keys[0]}   (${n} in lab/store-presets.json)`);
    return json(res, 200, { ok: true, count: n });
  }

  if (p === '/api/save' && req.method === 'POST') {
    const b = JSON.parse(await readBody(req, 64 * 1024 * 1024));
    const lang = b.lang === 'fr' ? 'fr' : 'en';
    const name = safeName(b.name);
    if (!name) return json(res, 400, { error: 'no name' });
    const comma = String(b.data || '').indexOf(',');
    if (comma < 0) return json(res, 400, { error: 'no image' });

    /* JPEG, always: 182 pictures of painted artwork over a capture is 34 MB
       as JPEG and 450 MB as PNG, and a store listing has no use for a
       lossless one — see docs/ASSETS.md. */
    const itch = /-itch(-\d+)?$/.test(name);
    /* itch is language-free: the English cut is the one kept, the French
       twin a save always sends is dropped. */
    if (itch && lang !== 'en') return json(res, 200, { ok: true, skipped: true });
    const out = itch ? path.join(STORE_DIR, 'itch', name + '.jpg')
      : path.join(STORE_DIR, 'google', lang, name + '.jpg');
    /* A slot is written once. The name came from /api/next, so a collision
       here means two saves raced or a stale page asked — either way the
       picture on disk is somebody's and is not overwritten. */
    if (fs.existsSync(out)) {
      return json(res, 409, { error: path.relative(ROOT, out) + ' already exists — reload the page' });
    }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(b.data.slice(comma + 1), 'base64'));
    const kb = Math.round(fs.statSync(out).size / 1024);
    const rel = path.relative(ROOT, out);
    console.log(`  wrote   ${rel}  (${kb} KB)`);
    return json(res, 200, { ok: true, path: rel, kb });
  }

  // static: the page itself, and the two directories it is allowed to read.
  let file = null;
  if (p === '/' || p === '/store-card.html') file = path.join(ROOT, 'lab', 'store-card.html');
  else if (p.startsWith('/assets/') || p.startsWith('/lab/')) file = path.join(ROOT, p.slice(1));
  if (sendFile(res, file, [path.join(ROOT, 'assets'), path.join(ROOT, 'lab')])) return;
  notFound(res, p);
}

function start() {
  const n = Object.keys(catalogue().games).length;
  console.log(`  ${n} games, assets/ served live, saves land in assets/image/<store>/<lang>/`);
  console.log('  layouts in lab/store-presets.json — shoot-store.mjs reads them');
}

if (isMain(import.meta.url)) {
  listen(handle, {
    port: portArg(8091), label: 'store composer', restart: 'pkill -f serve-store.mjs && make store',
    ready(url) { console.log(`\n  store composer   ${url}`); start(); console.log(''); }
  });
}
