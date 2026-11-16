#!/usr/bin/env node
/*
  play-push — a game's Google Play listing, sent through the Play Developer API.

    node tools/publish/play-push.mjs --game=orbinity --dry-run
    node tools/publish/play-push.mjs --game=orbinity
    node tools/publish/play-push.mjs --all
    node tools/publish/play-push.mjs --game=orbinity --bundle      (also the .aab → internal testing)
    node tools/publish/play-push.mjs --game=orbinity --no-images   (text only)
    make play GAME=orbinity [DRY=1] [BUNDLE=1]        make play ALL=1

  What it sends is what the Play listing desk shows (`make listings`), read
  from the same places at the same moment: the title, `android.copy.<lang>
  .short`, the full description `playFull` builds out of `itch.page.<lang>`,
  the icon gen-native writes, the feature graphic and the screenshots of
  assets/image/google/<lang>/, and with --bundle the signed .aab of
  `make android`, released on the internal track with its release notes.
  English is en-US, French fr-FR; a language whose full description is not
  written is skipped rather than sent half empty.

  Everything goes into ONE edit per game, which Play applies all at once or
  not at all: the listings, then the pictures (each slot emptied, then
  refilled in gallery order), then the bundle and the track, then
  `edits:validate` — Play's own check of the whole edit. --dry-run stops
  there and deletes the edit, so a dry run is the server's verdict with
  nothing changed. Otherwise the edit is committed.

  What the API cannot do stays in the console, and the desk says so: create
  the app, the App content declarations, the category, sending for review and
  the production release. The app must exist, and have had its first bundle
  uploaded by hand, before anything here can reach it.

  The credentials are a Google Cloud service account invited in the Play
  Console (Users and permissions): its JSON key lives OUTSIDE the repo, at
  ~/.newrare/play-service-account.json (or $PLAY_KEY), next to the signing
  properties. Nothing here prints any of it.
*/

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { playFull } from './store-meta.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KEY_FILE = process.env.PLAY_KEY || path.join(os.homedir(), '.newrare', 'play-service-account.json');
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';
const UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/';
const SITE = { email: 'contact@newrare.app', url: 'https://newrare.app' };
const LANGS = [['en-US', 'en'], ['fr-FR', 'fr']];

const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--game=')) || '').split('=')[1] || null;
const all = argv.includes('--all');
const dry = argv.includes('--dry-run');
const withBundle = argv.includes('--bundle');
const withImages = !argv.includes('--no-images');

// ── auth ───────────────────────────────────────────────────────────────────
/* A service account signs its own short-lived assertion (RS256 JWT) and
   trades it for an access token: no library, two requests, one hour. */

let cached = null;
async function token() {
  if (cached && cached.until > Date.now() + 60000) return cached.value;
  if (!existsSync(KEY_FILE)) throw new Error(`no service account key at ${KEY_FILE} — see the header of tools/publish/play-push.mjs`);
  const key = JSON.parse(readFileSync(KEY_FILE, 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const claims = b64({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: key.token_uri, iat: now, exp: now + 3600
  });
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claims}`).sign(key.private_key, 'base64url');
  const r = await fetch(key.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${sig}` })
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`token refused: ${j.error_description || j.error || r.status}`);
  cached = { value: j.access_token, until: Date.now() + j.expires_in * 1000 };
  return cached.value;
}

/* One call. A JSON body is sent as JSON, a Buffer as the media type given;
   an error carries Play's own message, which is what says what to fix. */
async function call(method, url, body, type) {
  const headers = { Authorization: `Bearer ${await token()}` };
  let payload;
  if (Buffer.isBuffer(body)) { headers['Content-Type'] = type; payload = body; }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(url, { method, headers, body: payload });
  const text = await r.text();
  const j = text ? JSON.parse(text) : {};
  if (!r.ok) {
    const e = new Error(`${method} ${url.replace(/^.*\/applications\//, '')} → ${r.status} ${(j.error && j.error.message) || text}`);
    e.status = r.status;
    e.play = (j.error && j.error.message) || '';
    throw e;
  }
  return j;
}

// ── what a game sends ──────────────────────────────────────────────────────

function manifestOf(slug) {
  const m = JSON.parse(readFileSync(path.join(ROOT, 'games', slug, 'manifest.json'), 'utf8'));
  m.slug = m.slug || slug;
  return m;
}

function slugs() {
  if (only) return [only];
  return readdirSync(path.join(ROOT, 'games')).filter((s) => {
    const f = path.join(ROOT, 'games', s, 'manifest.json');
    if (!existsSync(f)) return false;
    const m = JSON.parse(readFileSync(f, 'utf8'));
    return (m.targets || []).includes('android') && m.android && m.android.appId;
  }).sort();
}

const rel = (...p) => path.join(ROOT, ...p);
const listDir = (dir, re) => (existsSync(rel(dir)) ? readdirSync(rel(dir)).filter((f) => re.test(f)).sort().map((f) => path.join(dir, f)) : []);

/* The pictures of one language, slot by slot, in gallery order. The tablet
   slots take the same landscape shots, as the desk says. */
function picturesOf(slug, lang) {
  const g = `assets/image/google/${lang}`;
  const desk = listDir(g, new RegExp(`^${slug}-desk-\\d+\\.(jpg|png)$`)).slice(0, 8);
  return {
    icon: [`native/${slug}/store/icon-512.png`].filter((f) => existsSync(rel(f))),
    featureGraphic: [`${g}/${slug}-feature.jpg`].filter((f) => existsSync(rel(f))),
    phoneScreenshots: listDir(g, new RegExp(`^${slug}-\\d+\\.(jpg|png)$`)).slice(0, 8),
    sevenInchScreenshots: desk,
    tenInchScreenshots: desk
  };
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

// ── one game, one edit ─────────────────────────────────────────────────────

async function push(slug) {
  const m = manifestOf(slug);
  const a = m.android || {};
  const pkg = a.appId;
  if (!pkg) throw new Error('no android.appId in the manifest');
  const said = [];

  const edit = await call('POST', `${API}${pkg}/edits`, {});
  const E = `${API}${pkg}/edits/${edit.id}`;
  const U = `${UPLOAD}${pkg}/edits/${edit.id}`;
  try {
    await call('PUT', `${E}/details`, { defaultLanguage: 'en-US', contactEmail: SITE.email, contactWebsite: SITE.url });

    for (const [code, lang] of LANGS) {
      const full = playFull(m, lang);
      const short = (a.copy && a.copy[lang] && a.copy[lang].short) || (m.copy && m.copy[lang] && m.copy[lang].tagline) || '';
      if (!full || !short) { said.push(`${code} skipped (no ${!full ? 'full' : 'short'} description)`); continue; }
      await call('PUT', `${E}/listings/${code}`, { language: code, title: m.title, shortDescription: short, fullDescription: full });
      let line = `${code} text`;

      if (withImages) {
        const counts = [];
        for (const [type, files] of Object.entries(picturesOf(slug, lang))) {
          if (!files.length) continue;          // an empty slot locally is left as Play has it
          await call('DELETE', `${E}/listings/${code}/${type}`);
          for (const f of files) {
            await call('POST', `${U}/listings/${code}/${type}?uploadType=media`, readFileSync(rel(f)), MIME[path.extname(f)]);
          }
          counts.push(`${type} ${files.length}`);
        }
        line += counts.length ? ` + ${counts.join(', ')}` : ' (no pictures yet)';
      }
      said.push(line);
    }

    if (withBundle) {
      const aab = `native/${slug}/android/app/build/outputs/bundle/release/app-release.aab`;
      if (!existsSync(rel(aab))) throw new Error(`no bundle — make android GAME=${slug}`);
      const b = await call('POST', `${U}/bundles?uploadType=media`, readFileSync(rel(aab)), 'application/octet-stream');
      const release = (status) => ({
        track: 'internal',
        releases: [{
          name: `${a.versionName} (${b.versionCode})`, versionCodes: [String(b.versionCode)], status,
          releaseNotes: [{ language: 'en-US', text: `Version ${a.versionName}.` }, { language: 'fr-FR', text: `Version ${a.versionName}.` }]
        }]
      });
      /* An app that was never published only takes draft releases: try the
         live one, fall back on the draft Play asks for. */
      try { await call('PUT', `${E}/tracks/internal`, release('completed')); said.push(`bundle ${b.versionCode} → internal`); }
      catch (e) {
        if (!/draft/i.test(e.play)) throw e;
        await call('PUT', `${E}/tracks/internal`, release('draft'));
        said.push(`bundle ${b.versionCode} → internal (draft: publish it in the console)`);
      }
    }

    await call('POST', `${E}:validate`);
    if (dry) {
      await call('DELETE', E);
      return `valid, nothing sent (dry run) — ${said.join(' · ')}`;
    }
    /* An app whose changes are reviewed by hand (managed publishing, or one
       still under review) refuses an automatic send: commit without it, and
       the console's Publishing overview sends them. */
    try { await call('POST', `${E}:commit`); }
    catch (e) {
      if (!/changesNotSentForReview|sent for review/i.test(e.play)) throw e;
      await call('POST', `${E}:commit?changesNotSentForReview=true`);
      said.push('changes waiting in the Publishing overview');
    }
    return `committed — ${said.join(' · ')}`;
  } catch (e) {
    await call('DELETE', E).catch(() => {});
    throw e;
  }
}

async function main() {
  if (!only && !all) {
    console.error('usage: play-push.mjs --game=<slug> | --all   [--dry-run] [--bundle] [--no-images]');
    process.exit(1);
  }
  let failed = 0;
  for (const slug of slugs()) {
    try { console.log(`OK    ${slug.padEnd(14)} ${await push(slug)}`); }
    catch (e) { failed++; console.log(`FAIL  ${slug.padEnd(14)} ${e.message}`); }
  }
  if (failed) process.exit(1);
}

main().catch((e) => { console.error('play-push failed:', e.message); process.exit(1); });
