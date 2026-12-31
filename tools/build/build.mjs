#!/usr/bin/env node
/*
  build — assemble a game from the motor plus the game's own sources.

    node tools/build/build.mjs                          # every game, --target=playable
    node tools/build/build.mjs --game=vipera
    node tools/build/build.mjs --check                  # assert the output is unchanged
    node tools/build/build.mjs --target=playable --game=vipera

  Targets:
    playable   the single self-contained games/<slug>/index.html ad networks get
    web        the same game for the newrare site and itch — see --target=web below
    android    the same web build, for Capacitor to wrap — see --target=android

  A game's manifest lists the targets it is meant for; a build for a target the
  manifest does not list is skipped and reported.

  --check builds in memory and compares against the committed index.html. A
  non-empty diff means the sources and the artifact disagree: that is the
  acceptance test of the extraction, and the CI gate.

  Inputs:
    packages/shell/motor.css        packages/shell/script-open.js
    packages/engine/engine.js       packages/platform/<mraid|web|capacitor|gamepix|poki|crazygames>.js
    packages/shell/shell.js         packages/engine/bootstrap.js
    packages/shell/screenfx.{css,js} (joined to motor.css and shell.js)
    packages/shell/script-close.js
    games/<slug>/page.html          {{MOTOR_CSS}} {{SKIN_CSS}} {{SCRIPT}}
    games/<slug>/skin.css           games/<slug>/game.js
    games/<slug>/manifest.json      slug, targets, title…

  --target=web builds the same motor and the same game with the ad glue swapped
  and a menu added, and nothing forked —

    packages/platform/web.js replaces packages/platform/mraid.js as section 4,
      so there is no MRAID, no store link, and the CTA bar's band goes back to
      the play area
    packages/frame-web/frame.css after the motor stylesheet: the dressing that
      fills the empty bands around a portrait game on a desktop screen
    window.__WEB__ in the bootstrap, the handle packages/webshell reads
    packages/webshell/{menu.css, menu.js} after the motor: the intro becomes a
      menu (PLAY / LEADERBOARD / OPTIONS / HELP) and the how-to-play demo moves
      into the Help panel
    CONFIG.web from the manifest's own `web` block, which is where a game
      translates the menu (see packages/webshell/menu.js)

  …and it has two destinations, because the two outlets want opposite things:

    --dest=site (default)  dist/web/ — the motor is ONE hashed file shared by
      every game, and the assets are files instead of base64. The second game a
      visitor opens re-downloads neither. This is what tools/build/build-site.mjs
      ships.
    --dest=itch            dist/itch/<slug>/index.html — one self-contained file
      again: an itch project is uploaded on its own, so it has nobody to share a
      cache with, and a single file is the least that can go wrong in their
      sandbox. Push it with tools/publish/deploy-itch.mjs.
    --dest=gamepix         dist/gamepix/<slug>/index.html — the same single
      document for the GamePix portal, one adapter apart:
      packages/platform/gamepix.js is section 4 instead of web.js, and the
      portal's SDK is loaded by a <script> in the <head>, in front of the game
      (gamepixHead, below). That tag is the ONE external request any build of
      this repo makes, and this destination is the only one that makes it: the
      portal refuses a game without its SDK. `make gamepix GAME=<slug>` zips
      the document for the upload.
    --dest=poki            dist/poki/<slug>/index.html — the same single
      document for Poki, with packages/platform/poki.js as section 4 and
      Poki's SDK loaded by a <script> in the <head> (pokiHead, below). Like
      gamepix, the only destination allowed that external request: Poki
      serves its own SDK and blocks everything else. `make poki GAME=<slug>`
      zips it for the upload.
    --dest=crazygames      dist/crazygames/<slug>/index.html — the same single
      document for CrazyGames, with packages/platform/crazygames.js as
      section 4 and the portal's SDK v3 loaded by a <script> in the <head>
      (crazygamesHead, below). Same rule as gamepix and poki: the one
      external request, made by this destination only.
      `make crazygames GAME=<slug>` zips it for the upload.

  --target=android is that same web build with the third platform adapter —
  packages/platform/capacitor.js instead of web.js — written to
  dist/android/<slug>/index.html as one self-contained document. A Capacitor
  app has nobody to share a cache with either, and the whole bundle is on the
  device, so the split build buys it nothing. Everything the web target adds
  travels with it: the menu, the options, the FR/EN switch, the game's typeface
  and its painted artwork.

    node tools/build/build.mjs --target=android --game=radiam
    node tools/publish/gen-native.mjs radiam        # → native/radiam/

  Iterate on a game with `node tools/lab/serve-site.mjs`: it runs the site build
  and serves it with reload on save, so what you play locally is the web build
  the site ships.
*/

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { splitGameJs } from '../lib/parts.mjs';
import { derivedRates } from '../lib/economy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const target = (argv.find((a) => a.startsWith('--target=')) || '--target=playable').split('=')[1];
const dest = (argv.find((a) => a.startsWith('--dest=')) || '--dest=site').split('=')[1];
const only = (argv.find((a) => a.startsWith('--game=')) || '').split('=')[1] || null;
/* --lab: the web build of the TEMPLATE too, at dist/web/template/. The template
   ships nowhere, so no outlet asks for it; the events bench does
   (tools/lab/serve-events.mjs), because the template's starter game is the
   picker's first entry and its callouts are fired through the motor like any game's.
   build-site.mjs copies the games of its catalogue and nothing else, and it
   rebuilds dist/web without this flag, so the template never reaches the site. */
const LAB = argv.includes('--lab');

const TARGETS = ['playable', 'web', 'android'];
if (!TARGETS.includes(target)) {
  console.error(`--target=${target} is not implemented (have: ${TARGETS.join(', ')}). See docs/INDUSTRIALIZATION.md.`);
  process.exit(1);
}

/* The android target is the web build in a WebView: same menu, same shell,
   same artwork, one adapter apart. Everything below that asks "is this the web
   target?" is really asking this. */
const WEBISH = target === 'web' || target === 'android';

const DESTS = ['site', 'itch', 'gamepix', 'poki', 'crazygames'];
if (!DESTS.includes(dest)) {
  console.error(`--dest=${dest} is not implemented (have: ${DESTS.join(', ')}).`);
  process.exit(1);
}
if (dest !== 'site' && target !== 'web') {
  console.error(`--dest is only meaningful with --target=web.`);
  process.exit(1);
}

// The web and android builds write under dist/, never over the committed
// artifacts: games/<slug>/index.html is the playable and nothing else.
const DIST_TARGET = WEBISH;

/* The site gets the split build (one shared motor, assets as files); every
   other output is one self-contained document. */
const SPLIT = target === 'web' && dest === 'site';
const OUT_DIR = target === 'android' ? 'dist/android'
              : dest === 'itch' ? 'dist/itch'
              : dest === 'gamepix' ? 'dist/gamepix'
              : dest === 'poki' ? 'dist/poki'
              : dest === 'crazygames' ? 'dist/crazygames'
              : 'dist/web';

const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');
const readBin = (rel) => readFile(path.join(ROOT, rel));
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8);

/*
  A build unit is anything assembled from the motor: every game, and the template
  itself, so the template never holds a second copy of the motor.
*/
function units() {
  const all = readdirSync(path.join(ROOT, 'games'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((slug) => existsSync(path.join(ROOT, 'games', slug, 'page.html')))
    .sort()
    .map((slug) => ({ name: slug, dir: path.join('games', slug), out: path.join('games', slug, 'index.html') }));

  if (existsSync(path.join(ROOT, 'template', 'page.html'))) {
    all.push({ name: 'template', dir: 'template', out: path.join('template', 'game-template.html'), template: true });
  }

  if (!only) return all;
  const picked = all.filter((u) => u.name === only);
  if (picked.length === 0) {
    console.error(`unknown or unextracted unit: ${only}`);
    process.exit(1);
  }
  return picked;
}

async function manifestOf(unit) {
  if (unit.template) return null;
  const file = path.join(unit.dir, 'manifest.json');
  if (!existsSync(path.join(ROOT, file))) return null;
  const m = JSON.parse(await read(file));
  if (m.slug !== unit.name) throw new Error(`${file}: slug says "${m.slug}", folder says "${unit.name}"`);
  /* A round pays its score with the last two or three digits dropped, times
     the player's level, and the end screen dims the dropped digits to show it
     (docs/META.md). Any other rate is a sum the player cannot do by eye. */
  const per = m.web && m.web.meta && m.web.meta.coinsPer;
  if (per != null && per !== 100 && per !== 1000) {
    throw new Error(`${file}: web.meta.coinsPer is ${per} — it must be 100 or 1000`);
  }
  /* The ticket price and the xp rate are DERIVED from the game's reference
     round (tools/lib/economy.mjs) and injected by webConfigJs: a figure typed
     in a manifest is the drift that rule exists to end. */
  const meta = m.web && m.web.meta;
  if (meta) {
    for (const k of ['ticketPrice', 'xpPer', 'roundCoins', 'galleryRounds']) {
      if (meta[k] != null) {
        throw new Error(`${file}: web.meta.${k} is derived (tools/lib/economy.mjs) — set web.meta.roundScore instead`);
      }
    }
  }
  /* A double sold back for a ticket or more makes the machine pay for itself:
     every pull costs at least one ticket and hands over one sticker. The
     default is a share of the ticket (packages/webshell/meta.js, SELL). */
  const sell = meta && meta.sell;
  if (sell) {
    const price = derivedRates(m.web).ticketPrice;
    if (sell.some((v) => v >= price)) {
      throw new Error(`${file}: web.meta.sell ${JSON.stringify(sell)} — every price must stay under the ticket (${price})`);
    }
  }
  await resolveFront(m, unit.name, file);
  resolveTower(m, unit.name);
  await resolveTheme(m, file);
  return m;
}

/*
  THE THEMES — one material for everything a game shows around its round:
  the buttons of every view, the top bar, the round's foot bar and HUD
  readouts, the menu, the titles, the cards, the sheets and the notices.

  A theme is chosen and tuned in lab/mobile-theme.html and EXPORTED from it
  (tools/lab/export-themes.mjs) into packages/themes/: `<key>.css`, the patch
  the lab lays over a frame, and themes.json — whether its controls wobble,
  the colours the sticker machine's painter takes per game and a game's own
  lines. A game wears one by naming it, `"web": { "theme": "casino" }`, and
  only on the web targets: a playable keeps the motor's own look.

  What the build adds, the patch LAST of every stylesheet (after the front's,
  so it has the last word) — a shared `theme-<key>.<hash>.css` in the split
  build, the tail of the one <style> in a single file — and `CONFIG.theme`,
  `{ key, still, paint }`, which the shell reads: `still` turns the jelly's
  wobble off (shell.js, Jelly), `paint` re-inks the sticker machine (album.js,
  `pc`). The lab finds the shipped stylesheet by its id (`th-ship`) to put it
  aside while it tries another theme on the same build.
*/
const THEME_DIR = 'packages/themes';
let themeIndex = null;
async function themesOf() {
  if (!themeIndex) themeIndex = JSON.parse(await read(`${THEME_DIR}/themes.json`));
  return themeIndex;
}
async function resolveTheme(m, where) {
  const key = m.web && m.web.theme;
  if (key == null) return;
  const all = await themesOf();
  if (!all[key]) throw new Error(`${where}: web.theme "${key}" is not a theme (${Object.keys(all).join(', ')}) — see ${THEME_DIR}/themes.json`);
}
async function themeParts() {
  const all = await themesOf(), out = {};
  for (const key of Object.keys(all)) out[key] = await read(`${THEME_DIR}/${key}.css`);
  return out;
}
/* the theme a game wears, with what the shell is handed and its own lines */
async function themeOf(manifest, slug) {
  const key = manifest && manifest.web && manifest.web.theme;
  if (!key) return null;
  const t = (await themesOf())[key];
  return {
    key,
    extra: (t.extra && t.extra[slug]) || '',
    js: `
  /* ---- web target: the interface theme (tools/build/build.mjs, THE THEMES) ---- */
  CONFIG.theme = ${JSON.stringify({ key, still: !t.wobble, paint: (t.paint && t.paint[slug]) || null })};
`
  };
}

/*
  `targets` in the manifest lists the outlets a game is meant for. A build for a
  target it does not list is skipped and reported.
*/
function wantsTarget(manifest) {
  if (!manifest || !Array.isArray(manifest.targets)) return true;
  return manifest.targets.includes(target);
}

/*
  Section 4 is the one region that is chosen by the target rather than shared:
  a playable talks to MRAID, a web build talks to the page. Same interface, so
  the shell and the bootstrap above and below it never change.
*/
const PLATFORM = target === 'android' ? 'packages/platform/capacitor.js'
               : target === 'web' && dest === 'gamepix' ? 'packages/platform/gamepix.js'
               : target === 'web' && dest === 'poki' ? 'packages/platform/poki.js'
               : target === 'web' && dest === 'crazygames' ? 'packages/platform/crazygames.js'
               : target === 'web' ? 'packages/platform/web.js'
               : 'packages/platform/mraid.js';

async function loadMotor() {
  const [motorCssOwn, scriptOpen, engine, platform, shellOwn, bootstrap, scriptClose, sfxCss, sfxJs] = await Promise.all([
    read('packages/shell/motor.css'),
    read('packages/shell/script-open.js'),
    read('packages/engine/engine.js'),
    read(PLATFORM),
    read('packages/shell/shell.js'),
    read('packages/engine/bootstrap.js'),
    read('packages/shell/script-close.js'),
    read('packages/shell/screenfx.css'),
    read('packages/shell/screenfx.js')
  ]);
  /* The full-screen effects (ScreenFx) are two files of their own rather
     than a block of shell.js and motor.css, because lab/screen-fx.html loads
     them as they are: the page that tunes the presets runs the code that
     ships. They join the motor here, the stylesheet after motor.css and the
     module after the shell, so nothing downstream knows they were apart. */
  const motorCss = motorCssOwn + '\n' + sfxCss;
  const shell = shellOwn + '\n' + sfxJs;

  /* Delta 1 — the desktop dressing rides with the motor stylesheet, before the
     SKIN, so a game can still override any of it. Web target only: a playable
     always fills its ad container, so it has no empty band to dress. */
  const frame = WEBISH ? await read('packages/frame-web/frame.css') : '';

  return {
    motorCss: frame ? motorCss + '\n' + frame : motorCss,
    scriptOpen, engine, platform, shell, bootstrap, scriptClose
  };
}

// The bootstrap ends by calling init(); the handle goes in just before that.
const INIT_CALL = '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);';

const WEB_HANDLE = `  /* ---- web target: the handle packages/webshell reads. Injected by
     tools/build/build.mjs --target=web, absent from every other target.

     It is a plain list of references, never behaviour: the menu, the panels
     and the settings live in packages/webshell, so what the web front end
     does can change without touching the motor or this builder. ---- */
  window.__WEB__ = {
    CONFIG: CONFIG, ASSETS: ASSETS,
    Store: Store, Sound: Sound, Music: Music, Pop: Pop, Notify: Notify, Lang: Lang, Desk: Desk, upper: upper,
    Fx: Fx, Overlay: Overlay, ScreenFx: ScreenFx, Beat: Beat, Game: Game, Round: Round, Loop: Loop, Enter: Enter,
    Fit: Fit, HUD: HUD, Decor: Decor, Cross: Cross, Jelly: Jelly, Art: Art, view: view, Layout: Layout, Record: Record, Coach: Coach,
    start: startGame, setState: setState, onState: onState, onResult: onResult,
    onOutro: onOutro, onReveal: onReveal, onEndBeat: onEndBeat, Confetti: Confetti,
    endRound: endRound, applyCopy: applyCopy,
    state: function () { return State; },
    ending: function () { return ending; },
    render: frameRender,
    clearWorld: function () { ctx.clearRect(0, 0, view.w, view.h); }
  };

`;

function withWebHandle(bootstrap) {
  if (!bootstrap.includes(INIT_CALL)) throw new Error('bootstrap changed: cannot find the init() call');
  return bootstrap.replace(INIT_CALL, WEB_HANDLE + INIT_CALL);
}

/*
  THE GAME'S TYPEFACE — web target only.

  A game names one family of assets/motor/font/ in its manifest (`web.font`), and the
  builder puts the face in front of its SKIN, so what follows can override any
  of it. Every family in the pack is OFL 1.1 and is EMBEDDED, never fetched:
  base64 in the single-file build, a file next to the other assets in the split
  one. A playable ships no font at all — the pack belongs to the web front end.

  Two tokens travel with the face, and packages/webshell/menu.css reads them:

    --web-font   the family, with its system fallback stack
    --web-fw     the weight to use where the design wants a heavy face. A
                 single-weight family keeps 400: asking a 400-only face for 900
                 makes the browser synthesize the bold, which smears a face
                 that is already fat.

  A face that reads small at the size it is asked for carries `adjust` in
  fonts.json, written here as the face's `size-adjust`: Bebas Neue's caps are
  0.39 em wide where the five others stand between 0.61 and 0.82, so a label at
  the 18 px floor was a label nobody could read on a phone. The face is drawn
  bigger and no font-size moves, so the floors, the measured titles and every
  rule of a SKIN keep the numbers they have.
*/
let FONT_PACK = null;

async function fontPack() {
  if (!FONT_PACK) FONT_PACK = JSON.parse(await read('assets/motor/font/fonts.json'));
  return FONT_PACK;
}

function fontFaceCss(f, src) {
  return `  /* ---- web target: the game's typeface, from assets/motor/font/${f.file}.
     SIL Open Font License 1.1 — the licence travels in
     assets/motor/font/${f.licence}. Embedded, never fetched: a game still works
     over file:// and inside a sandboxed iframe.
     These are DEFAULTS — they sit before the SKIN, which can override them. ---- */
  @font-face {
    font-family:"${f.family}";
    src:url(${src}) format("woff2");
    font-weight:${f.variable ? '400 900' : '400'};
    font-style:normal;
    font-display:block;${f.adjust ? `
    size-adjust:${f.adjust}%;` : ''}
  }
  :root { --web-font:"${f.family}", ${f.stack}; --web-fw:${f.heavy}; }
  #frame { font-family:var(--web-font); }
  /* the places the motor asks for the heaviest weight it can get */
  #intro-title, #hud-score, .hud-pill, .eo-title, .eo-score, .btn {
    font-weight:var(--web-fw);
  }

`;
}

/*
  Returns the CSS to prepend to the SKIN and, for the split build, the woff2 to
  write next to the game's other assets. `mode` is "file" there and "inline"
  for every self-contained document.
*/
async function gameFont(manifest, mode) {
  const key = manifest && manifest.web && manifest.web.font;
  if (!key) return { css: '', file: null };
  const pack = await fontPack();
  const f = pack[key];
  if (!f) throw new Error(`${manifest.slug}: web.font "${key}" is not in assets/motor/font/fonts.json`);
  const buf = await readBin('assets/motor/font/' + f.file);
  if (mode === 'file') {
    const name = `${key}.${hash(buf)}.woff2`;
    return { css: fontFaceCss(f, `assets/${name}`), file: { name, buf } };
  }
  return { css: fontFaceCss(f, `data:font/woff2;base64,${buf.toString('base64')}`), file: null };
}

/*
  THE GAME'S PAINTED ARTWORK — CONFIG.art.

  `assets/image/embed/` holds the shipping cut of the artwork: WebP, sized for the
  720x1280 design space, written by `tools/lab/encode-art.mjs` out of the
  masters in `assets/image/master/` (which are 2 MB PNGs and ship nowhere). The build
  reads what is there and embeds it; it never encodes, so it stays fast.

  A FILE NAME IS THE WHOLE DECLARATION. `assets/image/embed/<slug>-<role>.webp` becomes
  `CONFIG.art.<camelRole>`, so adding a picture to a game is adding a file and
  nothing else — no manifest key, no ASSETS edit, no list to keep in sync
  thirteen times. The roles the motor knows are documented in encode-art.mjs;
  anything else rides along for the game itself to use, which is how slipdeck's
  three court-card illustrations arrive without a special case.

  It is CONFIG rather than ASSETS for one concrete reason: the split site build
  externalizes data URIs out of the config region into hashed files
  (see externalizeAssets), so the same source gets base64 in a playable and a
  cacheable .webp on the site, with nothing target-aware in the art itself.

  `background-desk` is the one exception, and it is skipped outside the web
  target: it dresses the empty bands around the frame on a desktop window,
  which only exist on the web (packages/frame-web/frame.css). A playable runs
  in a fixed ad iframe and would carry 30 KB it can never show — the same
  reason a playable ships no font.
*/
const ART_DIR = 'assets/image/embed';
/* `background-home` is the VILLAGE'S GROUND, and it is web-only for the same
   reason `background-desk` is: the menu the houses stand on only exists on the
   web target. A playable's intro IS the ad's first screen — one title, one
   sentence and one button — so it would carry 170 KB of a hub it can never
   show. */
const WEB_ONLY_ART = ['background-desk', 'background-home'];

/* A STYLE SET beyond its first member is web-only too, for the same reason and
   at a much larger scale. `<slug>-ball-<colour>-NN.webp` is games/radiam's bead
   in twenty designs and six colours: the LEVELS pick one design per pair of
   levels, so all of them belong to a target that has levels, and a playable —
   which is one round and no map — could never show the other fourteen. Left in,
   they would be ~1.8 MB of base64 in a creative capped at 5 MB, to draw a bead
   the ad never changes. Style 01 ships everywhere, because the ad should still
   be painted.
   It is a RULE and not a list because a list of ninety filenames is a list
   nobody keeps in step with the artwork. */
const WEB_ONLY_STYLE = /^ball-[a-z]+-(\d+)$/;

/* THE BRICK TEXTURES are the same case one game over. `<slug>-brick-<colour>-NN`
   is games/bouncetry's brick in twenty-three textures and five colours, and a
   stage paints its glass in ONE texture, all five colours of it. A playable is
   a round of the first biome, stages 1 to 6, so it keeps the six textures those
   stages use and the web build keeps all of them. */
const WEB_ONLY_BRICK = /^brick-[a-z]+-(\d+)$/;
const PLAYABLE_BRICKS = 6;

/* THE STICKER ALBUM is web-only wholesale, and it is the largest of the four
   exceptions: twenty cuts of one 5x4 sheet, ~730 KB, and a playable has no
   collection to put them in — no album, no machine, no shop, no map to earn
   one off (packages/webshell/meta.js). Left in, they would be ~975 KB of
   base64 in a creative capped at 5 MB, to draw nothing at all. Unlike the bead
   styles there is no first member to keep: the whole role belongs to the
   target that has a player who comes back. */
const WEB_ONLY_STICKER = /^sticker\d+$/;

/* THE VILLAGE'S HOUSES, for the third time and the same reason as the album:
   `<slug>-homeNN.webp` is a door on the web menu — the map, the ranking, the
   shop, the collection, the daily road, the options — and a playable has none
   of those screens to be a door to. Six cuts, ~280 KB, drawing nothing at all
   in a creative capped at 5 MB. Unlike the bead styles there is no first
   member to keep: a village with one house is not a village. */
const WEB_ONLY_HOUSE = /^home\d+$/;

/* AND THE SKY OVER THEM. `<slug>-cloud-<style>-NN.webp` is scenery adopted out
   of the shared cloud sheets and placed on the VILLAGE, which is the web
   menu's own view — so it is web-only for exactly the reason the houses are,
   and a playable that carried one would be paying for a picture it has no
   screen to draw. */
const WEB_ONLY_CLOUD = /^cloud-[a-z]+-\d+$/;

/* AND THE CAST: games/stratideck's 180 portraits, one per army, grade and
   tier plus every red officer in the blue uniform (`cast-blue-04-c`,
   `cast-turn-04-c`, adopted by tools/lab/cast-sheets.mjs). They are the
   barracks' — the deck, the collection, the card turned over to read who it
   is — and a playable has none of those screens. It deals its own deck and
   keeps its twenty grade faces. */
const WEB_ONLY_CAST = /^cast-(blue|red|turn)-\d\d-[a-z]$/;

/* And a SCENE SET, for the third time and the same reason: a game whose
   painted scene changes per band of the climb keeps one picture per band
   (`<slug>-background-phone-<name>.webp`, games/echomaze's five over thirty
   levels). A playable is one round at level 0, so it can only ever show the
   FIRST of them — the other four are ~390 KB of base64 for a scene the ad
   never reaches. The first is decided here, alphabetically, and it is the one
   the shell falls back to when there is no plain `background-phone`, so the
   two agree without a manifest key to keep in step. A game therefore puts
   that picture on its first band. */
const SCENE_SET = /^background-phone-[a-z0-9]+$/;
function firstScene(roles) {
  const set = roles.filter((r) => SCENE_SET.test(r)).sort();
  return set.length ? set[0] : null;
}

/* And a BIOME SET, the same rule a fourth time: a game that scrolls its round
   over a painted ground keeps one ground and one sheet of bank props per biome
   (`<slug>-ground-<biome>.webp`, `<slug>-bank-<biome>NN.webp`, games/vipera's
   five over thirty levels). A playable is one round with no level, so it only
   ever builds the FIRST biome — the others are megabytes of base64 for a burrow
   the ad never reaches. First is alphabetical, as for the scene set, so a game
   names its first biome to sort first. */
const BIOME_GROUND = /^ground-([a-z]+)$/;
const BIOME_BANK = /^bank-([a-z]+)\d+$/;
function firstBiome(roles) {
  const set = roles.map((r) => BIOME_GROUND.exec(r)).filter(Boolean).map((m) => m[1]).sort();
  return set.length ? set[0] : null;
}

/* games/vipera's EAGLE flies over the lair, the last biome, which no playable
   reaches: its three poses are web-only like the lair's own ground and banks. */
const WEB_ONLY_EAGLE = /^eagle-[a-z]+$/;
/* ...and its LIGHTNING strikes the temple, the third biome: web-only too. */
const WEB_ONLY_LIGHTNING = /^lightning\d+$/;

/* games/grudgeon's YOKAI: twenty, four per band of the climb, four poses
   each (`foe-<name>NN`). A playable is one dungeon of the first band, so it
   only ever meets the night school's four; the other sixteen are web-only. */
const WEB_ONLY_FOE = /^foe-[a-z]+\d+$/;
const PLAYABLE_FOE = /^foe-(hanako|teketeke|jinmenken|akamanto)\d+$/;

/* games/orbinity's five WORLDS: a backdrop per world (`space-<world>`) and a sheet of bodies per
   world or per special (`lunar-moon`, `pulsar-star`, `abyss-hole`), and the
   rocks of its streams and belts (`asteroidNN`). A playable
   is the game with no level, which paints its own nebula and its own planets,
   so all of it is web-only — the first world's twelve planets included, which
   would be half a megabyte of base64 in a creative that never shows them. */
const WEB_ONLY_ORBIT = /^space-(inner|lunar|pulsar|abyss|rift)$|^(inner|lunar|pulsar|abyss|rift)-[a-z]+-?\d+$|^asteroid-?\d+$/;

/* games/marshmelt's SPECIAL ROCKS: ice, cracked, crumbling and bomb, six
   designs in four states each (`rock-<kind>NN`). Only a row of the web
   climb puts one in the fall — the playable is the caldera as it shipped —
   so all ninety-six are web-only. Its marshmallow (`mallowNN`) is not. */
const WEB_ONLY_ROCK = /^rock-(ice|cracked|crumbling|bomb)\d+$/;
/* ...and four of its six plain materials. The playable's fall is boulders and
   slabs only: twenty-four pictures instead of seventy-two keeps the creative
   near its 2 MB target, and the game draws whichever materials a build carries. */
const WEB_ONLY_ROCK_MATERIAL = /^rock-(crystal|shard|pumice|obsidian)-\d+$/;
/* ...and three of the four rows of its FLAMES: the playable burns its rocks
   with the full blaze alone (flame07-12), the web build walks the four. */
const WEB_ONLY_FLAME = /^flame(0[1-6]|1[3-9]|2[0-4])$/;
/* ...and the cooled crust, the s'mores and the lava serpent, which only a
   web level's row ever puts in the cave. */
const WEB_ONLY_MARSH = /^(crust|smore|snake)\d+$/;

/* games/holepocalypse's climb: five fairways, seven zombies, five bosses, ten
   ball kinds and twenty supers. The playable is biome 1 with no level — the
   first fairway, the walker and the boomer, one side hole (explosive, kind01)
   and one super (ball rain, super01) — so everything a later band brings is
   web-only, ~2 MB of base64 a creative would never draw. Of the power
   effects the playable draws three: the explosion, the dust of a falling
   ball and the hole's shockwave. A shared frame (`frame-<theme>`, the time
   freeze's ice) is web-only too, until a playable draws one. */
const WEB_ONLY_HOLE = /^fairway-0[2-9]$|^(shield|mudder|digger|runner|necro)\d+$|^boss-[a-z]+\d+$|^kind(0[2-9]|10)$|^super(0[2-9]|1\d|20)$|^fx-(?!boom-|dust-|shock-)[a-z]+-\d+$|^frame-[a-z-]+$/;

/* games/foldiers' climb: the playable is stage 1 — the blue and red armies on
   the meadow scenery, and the paper poof of a battle — so the green camp, the
   works of every camp, the world pieces and the four later biomes' decor are
   web-only. */
const WEB_ONLY_FOLD = /^(army-green|works-(blue|red|green)|world|plains|woods|north|desert|jungle)\d+$/;

/* games/gelatile's biomes: the playable is biome 1, the bubble bath — its
   scene and its soap material — so the four later scenes and materials are
   web-only. */
const WEB_ONLY_GEL = /^(scene|texture)-(jungle|crystal|rice|beach|wood|bamboo|sand)$/;

/* games/parrynormal's five biomes: the playable is biome 1 — the forest scene,
   the witch, the bat and the jack-o'-lantern, the lightning super and the star
   and pumpkin pickups — so the four later scenes, every other monster and the
   dragon, the extras, the card portraits and the other pickups are web-only.
   (Its supers 02+ are covered by WEB_ONLY_HOLE, its stickers and houses by the
   generic rules above.) */
const WEB_ONLY_PARRY = /^scene-(graveyard|swamp|crypt|throne)$|^(wisp|spider|zombie|skeleton|ghost|mole|slime|frog|mosquito|shaman|knight|gargoyle|vampire|rat|imp|salamander|priest|dragon|extra|monster)\d+$|^pickup0[3-8]$/;

function webOnlyArt(role, roles) {
  if (WEB_ONLY_ART.includes(role)) return true;
  if (WEB_ONLY_GEL.test(role)) return true;
  if (WEB_ONLY_PARRY.test(role)) return true;
  if (WEB_ONLY_FOLD.test(role)) return true;
  if (WEB_ONLY_ROCK.test(role)) return true;
  if (WEB_ONLY_ROCK_MATERIAL.test(role)) return true;
  if (WEB_ONLY_FLAME.test(role)) return true;
  if (WEB_ONLY_MARSH.test(role)) return true;
  if (WEB_ONLY_HOLE.test(role)) return true;
  if (WEB_ONLY_ORBIT.test(role)) return true;
  if (WEB_ONLY_FOE.test(role) && !PLAYABLE_FOE.test(role)) return true;
  if (WEB_ONLY_STICKER.test(role)) return true;
  if (WEB_ONLY_HOUSE.test(role)) return true;
  if (WEB_ONLY_CLOUD.test(role)) return true;
  if (WEB_ONLY_CAST.test(role)) return true;
  if (WEB_ONLY_EAGLE.test(role)) return true;
  if (WEB_ONLY_LIGHTNING.test(role)) return true;
  const m = WEB_ONLY_STYLE.exec(role);
  if (m && Number(m[1]) !== 1) return true;
  const b = WEB_ONLY_BRICK.exec(role);
  if (b && Number(b[1]) > PLAYABLE_BRICKS) return true;
  const bm = BIOME_GROUND.exec(role) || BIOME_BANK.exec(role);
  if (bm && roles) return bm[1] !== firstBiome(roles);
  if (SCENE_SET.test(role) && roles) {
    const first = firstScene(roles);
    return !roles.includes('background-phone') ? role !== first : true;
  }
  return false;
}

/* `background-phone` → backgroundPhone, and `decor-ball-01` → decorBall01: the
   digits matter, because a role ending in a number is what the decor pool is
   made of and `decorBall-01` is not an identifier — it would land in the
   CONFIG.art literal as a syntax error, not as a missing picture. */
function camel(role) {
  return role.replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase());
}

async function gameArt(slug, forWeb) {
  const dir = path.join(ROOT, ART_DIR);
  if (!slug || !existsSync(dir)) return '';

  const prefix = slug + '-';
  const all = readdirSync(dir)
    .filter((f) => f.startsWith(prefix) && f.endsWith('.webp'))
    .map((f) => f.slice(prefix.length, -'.webp'.length));
  const roles = all
    .filter((role) => forWeb || !webOnlyArt(role, all))
    .sort();
  if (!roles.length) return '';

  const entries = [];
  for (const role of roles) {
    const buf = await readBin(path.join(ART_DIR, prefix + role + '.webp'));
    entries.push(`    ${camel(role)}: "data:image/webp;base64,${buf.toString('base64')}"`);
  }

  return `
  /* ---- the game's painted artwork, from assets/image/embed/${prefix}*.webp.
     Injected by tools/build/build.mjs; re-encode it with
     tools/lab/encode-art.mjs. The shell reads background-phone, title and the
     three character faces; packages/platform/web.js reads background-desk. ---- */
  CONFIG.art = (function (into, from) {
    into = into || {};
    for (var k in from) if (from.hasOwnProperty(k)) into[k] = from[k];
    return into;
  })(CONFIG.art, {
${entries.join(',\n')}
  });

`;
}

/*
  THE STUDIO SIGNATURE — CONFIG.brand.

  One mark, one line and one version number, in a discreet vertical rail down
  the left edge of the title screen (packages/shell/shell.js, Brand). It is the
  STUDIO's and not the game's, which is why it is injected here rather than
  written into thirteen sources: `assets/image/brand/newrare.webp` is the shipping
  cut of the site's own logo, encoded by tools/lab/encode-art.mjs, and every
  target carries it — a playable signs itself exactly like the web build does.

  The number is the manifest's `version`, and it falls back to
  `android.versionName` so a game on Play has one place to bump and not two.
  With neither, the rail keeps the mark and the line and shows no number.
*/
const BRAND_MARK = 'assets/image/brand/newrare.webp';
const BRAND_LABEL = 'Newrare';

async function brandJs(manifest) {
  if (!existsSync(path.join(ROOT, BRAND_MARK))) return '';
  const buf = await readBin(BRAND_MARK);
  const version = (manifest && (manifest.version ||
                   (manifest.android && manifest.android.versionName))) || '';
  return `
  /* ---- the studio signature, from ${BRAND_MARK} and the manifest's
     version. Injected by tools/build/build.mjs; packages/shell/shell.js draws
     it down the left edge of the title screen. ---- */
  CONFIG.brand = {
    label: ${JSON.stringify(BRAND_LABEL)},
    version: ${JSON.stringify(version)},
    mark: "data:image/webp;base64,${buf.toString('base64')}"
  };

`;
}

/*
  THE SHELL'S OWN ARTWORK — CONFIG.shellArt. Web target, and only for a game
  that declares `web.meta`.

  Six painted boxes — a gift closed and open, in three colours —
  `assets/image/shell/gift-{close,open}-NN.webp`, cut by
  tools/lab/cut-objects.mjs out of `assets/image/master/game-object-gift-*.png`
  and encoded by tools/lab/encode-art.mjs. They are the shell's, not a game's:
  the daily strip on the title screen and the three-box gift draw the same
  boxes for every game that has a wallet to pay into, so they cannot live under
  a slug the way `CONFIG.art` does. Same shape as CONFIG.brand, one directory
  along.

  It is gated on `web.meta` and not merely on the web target because the gift
  is the meta layer's ceremony: a game with no wallet never opens a box, and
  ~160 KB of base64 for a picture nothing draws is the one thing every art rule
  in this file exists to prevent.
*/
const SHELL_ART_DIR = 'assets/image/shell';

async function shellArtJs(manifest) {
  const meta = manifest && manifest.web && manifest.web.meta;
  if (!meta) return '';
  const dir = path.join(ROOT, SHELL_ART_DIR);
  if (!existsSync(dir)) return '';
  const roles = readdirSync(dir)
    .filter((f) => f.endsWith('.webp'))
    .map((f) => f.slice(0, -'.webp'.length))
    .sort();
  if (!roles.length) return '';

  const entries = [];
  for (const role of roles) {
    const buf = await readBin(path.join(SHELL_ART_DIR, role + '.webp'));
    entries.push(`    ${camel(role)}: "data:image/webp;base64,${buf.toString('base64')}"`);
  }

  return `
  /* ---- the web shell's own artwork, from ${SHELL_ART_DIR}/*.webp. Injected
     by tools/build/build.mjs --target=web for a game with a `+ '`web.meta`' + ` block;
     packages/webshell/{daily,meta}.js draw it. ---- */
  CONFIG.shellArt = {
${entries.join(',\n')}
  };

`;
}

/*
  THE TOWER'S ART — CONFIG.towerArt. Web target, for every game of the meta
  layer whose art is published (packages/webshell/tower.js, the album's third
  page).

  THE ART IS THE DECLARATION, as a painted piece's file name is: a game with a
  `web.meta` block has the tower the day `assets/image/tower/<slug>/tower.json`
  exists, and its manifest writes nothing (`resolveTower` sets
  `web.meta.tower` for the page). `"tower": false` leaves a game out; an
  object retunes it (`giftShare`, the share of random gifts that are a brick).

  Four kinds of picture, all painted from the side: sixteen bricks, the plinth
  they are stacked on, the forge that makes them and the world behind. They
  are tried and cut in the lab and published to `assets/image/tower/<slug>/`
  by tools/lab/tower-art.mjs, with `tower.json` — each brick's tier and the
  polygon the physics collides with, the plinth's flat top, the forge's mouth,
  the colour the background ends on. Committed and never encoded here, like
  assets/image/embed/. The pictures are keyed `towerBrick01`… so the split
  build names their files after what they are, and `geo` says which is which.
*/
const TOWER_DIR = 'assets/image/tower';

function resolveTower(m, slug) {
  const meta = m.web && m.web.meta;
  if (!meta || meta.tower != null) return;
  if (existsSync(path.join(ROOT, TOWER_DIR, slug, 'tower.json'))) meta.tower = true;
}

async function towerArtJs(manifest, slug, where) {
  const meta = manifest && manifest.web && manifest.web.meta;
  if (!meta || !meta.tower || !slug) return '';
  const dir = `${TOWER_DIR}/${slug}`;
  if (!existsSync(path.join(ROOT, dir, 'tower.json'))) {
    throw new Error(`${where}: web.meta.tower is set but ${dir}/tower.json does not exist — run node tools/lab/tower-art.mjs ${slug}`);
  }
  const geo = JSON.parse(await read(`${dir}/tower.json`));
  const entries = [];
  const take = async (o, key) => {
    if (!existsSync(path.join(ROOT, dir, o.file))) throw new Error(`${where}: ${dir}/${o.file} does not exist`);
    const buf = await readBin(`${dir}/${o.file}`);
    entries.push(`    ${key}: "data:image/webp;base64,${buf.toString('base64')}"`);
    const { file, ...rest } = o;
    return { art: key, ...rest };
  };
  const out = { bricks: [] };
  for (let i = 0; i < geo.bricks.length; i++) {
    out.bricks.push(await take(geo.bricks[i], 'towerBrick' + String(i + 1).padStart(2, '0')));
  }
  out.plinth = await take(geo.plinth, 'towerPlinth');
  out.forge = await take(geo.forge, 'towerForge');
  out.bg = await take(geo.bg, 'towerBg');

  return `
  /* ---- the tower's art, from ${dir}/. Injected by tools/build/build.mjs
     --target=web for a game with ` + '`web.meta.tower`' + `; packages/webshell/tower.js
     draws it. ---- */
  CONFIG.towerArt = {
${entries.join(',\n')},
    geo: ${JSON.stringify(out)}
  };

`;
}

/*
  THE LEVEL MAP'S LIBRARY — CONFIG.mapArt. Web target, and only for a game
  whose casual front draws its levels as a BOARD on islets
  (`web.casual.stages.layout: "board"`, the front's default —
  packages/front-casual/board.js).

  The pictures are shared material no game owns (assets/image/map/, cut by
  tools/lab/islets.mjs, see lab/islet-library.html): a theme's ground, five
  islets and a summit, the cover clouds, the floaters, and the board's
  painted pieces. The ones a game stands on are the map library's own record
  of it (assets/image/map/islets.json, read by `libraryMap`; a manifest may
  override a field in `web.casual.stages.map`) — the theme, the ground, the islets, the cloud set
  and how many pieces it has, the floater sheets and theirs — and only those
  are shipped, keyed by their file name (`space-islet-neon`). Beside them,
  each islet's bare ground (assets/image/map/zones.json, GENERATED by
  `islets.mjs zones`), which is what the board is fitted into so no level
  lands on the decor. Like every data URI of the config, the split build
  turns them into cached files.
*/
const MAP_DIR = 'assets/image/map';
const MAP_PIECES = ['boulder-1', 'boulder-2', 'boulder-3', 'pebble-1', 'pebble-2', 'pebble-3',
                    'pebble-4', 'pebble-5', 'pebble-6', 'portal-blue', 'portal-orange', 'key'];

async function mapArtJs(manifest, where) {
  const st = manifest && manifest.web && manifest.web.casual && manifest.web.casual.stages;
  if (!st || st.layout !== 'board' || !st.map) return '';
  const m = st.map, theme = m.theme;
  const nn = (v) => (v < 10 ? '0' : '') + v;
  /* an islet of another family is written family/name, as in the lab */
  const isle = (x) => (x.indexOf('/') < 0 ? `${theme}-islet-${x}` : x.replace('/', '-islet-'));
  const zoneKey = (x) => (x.indexOf('/') < 0 ? `${theme}-${x}` : x.replace('/', '-'));
  const names = [`${theme}-background${m.ground ? '-' + m.ground : ''}`];
  const isles = (m.islets || []).concat(m.summit || 'summit');
  for (const x of isles) names.push(isle(x));
  for (let i = 1; i <= (m.clouds || 0); i++) names.push(`${theme}-${m.cloud || 'cloud'}-${nn(i)}`);
  for (const [f, count] of Object.entries(m.floats || {})) {
    for (let i = 1; i <= count; i++) names.push(`${theme}-float-${f}-${nn(i)}`);
  }
  for (const p of MAP_PIECES) names.push(`piece-${p}`);

  const entries = [];
  for (const name of names) {
    const file = path.join(MAP_DIR, name + '.webp');
    if (!existsSync(path.join(ROOT, file))) throw new Error(`${where}: web.casual.stages.map names ${file}, which does not exist`);
    entries.push(`    "${name}": "data:image/webp;base64,${(await readBin(file)).toString('base64')}"`);
  }
  const zones = JSON.parse(await read(`${MAP_DIR}/zones.json`)).zones;
  const zs = isles.map((x) => `    "${zoneKey(x)}": ${JSON.stringify(zones[zoneKey(x)] || '')}`);

  return `
  /* ---- the level map's library, from ${MAP_DIR}/: what this game's board
     stands on, and where each islet's ground is bare. Injected by
     tools/build/build.mjs --target=web; packages/front-casual/board.js draws
     it. ---- */
  CONFIG.mapArt = {
${entries.join(',\n')}
  };
  CONFIG.mapZones = {
${zs.join(',\n')}
  };

`;
}

/*
  THE HOUSE SOUND KIT — CONFIG.kit and ASSETS.sounds["kit-<role>-<n>"]. Every
  target, every game, the template included.

  What the shell sounds like: one ROLE per thing a moment means (`tap`, `open`,
  `coin`, `star`, `reward`…), one to three takes each, cut and levelled by
  tools/lab/cut-kit.mjs out of assets/audio/kit/kit.json into
  assets/audio/kit/<role>-<n>.mp3 — committed, so this never runs ffmpeg.
  `Sound.ui(role, vol, rate)` plays them (packages/engine/engine.js). They used
  to be three clips copied into every game.js, which had drifted apart.

  A playable carries the roles kit.json lists under `playable` — the end
  screen's, ~20 KB — plus the roles its own game maps to, and the web target
  all of them: the rest belong to the web shell, which a creative does not have.

  A GAME joins the kit through its manifest: `"sfx": { "gem": "pickup/glass" }`
  maps a key its code already plays to one VARIANT of a gameplay role (a crash
  in one game is not a crash in another), injected as CONFIG.sfx, and
  `Sound.clip("gem")` plays that variant. A gameplay variant ships only to the
  games that map to it. A mapped key the game still EMBEDS is
  refused: those bytes would ship and never play.

  `"sfx": { "gem": "empty" }` is the one id that names no variant: the key
  plays nothing (the engine's clip skips it). It is where the kit page sends a
  key whose variant was deleted before anyone validated it, until a sound is
  picked for it on the events bench.
*/
const KIT_DIR = 'assets/audio/kit';
const KIT_EMPTY = 'empty';

async function kitJs(web, manifest, configSrc) {
  const file = path.join(ROOT, KIT_DIR, 'kit.json');
  if (!existsSync(file)) return '';
  const kit = JSON.parse(await readFile(file, 'utf8'));
  // Every variant by the id Sound.ui and a manifest name it: `tap`, `crash/glass`.
  const all = [];
  for (const [role, r] of Object.entries(kit.roles || {})) {
    for (const [variant, v] of Object.entries(r.variants || {})) {
      all.push({ id: r.group === 'shell' ? role : `${role}/${variant}`, role, variant, shell: r.group === 'shell', v });
    }
  }
  const map = (manifest && manifest.sfx) || {};
  for (const [key, id] of Object.entries(map)) {
    if (id !== KIT_EMPTY && !all.some((x) => x.id === id)) throw new Error(`manifest sfx.${key}: no variant "${id}" in ${KIT_DIR}/kit.json`);
    if (new RegExp(`(^|[\\s{,])"?${key}"?\\s*:\\s*"data:audio`, 'm').test(configSrc || '')) {
      throw new Error(`manifest sfx.${key} plays the kit's "${id}", and game.js still embeds ASSETS.sounds.${key} — remove the clip`);
    }
  }
  const mapped = new Set(Object.values(map));
  const meta = [], entries = [];
  for (const { id, role, variant, shell } of all) {
    // A shell role is the shell's: every web build, and a playable's end screen.
    // A gameplay variant ships only to a game that maps a key to it.
    const wanted = mapped.has(id) || (shell && (web || (kit.playable || []).includes(role)));
    if (!wanted) continue;
    const stem = `${role}-${variant}`;
    let n = 0;
    while (existsSync(path.join(ROOT, KIT_DIR, `${stem}-${n + 1}.mp3`))) {
      const buf = await readBin(path.join(KIT_DIR, `${stem}-${n + 1}.mp3`));
      entries.push(`    "kit-${stem}-${n + 1}": "data:audio/mpeg;base64,${buf.toString('base64')}"`);
      n++;
    }
    if (n) meta.push(`    ${JSON.stringify(id)}: { key: "kit-${stem}", n: ${n} }`);
  }
  if (!entries.length) return '';
  const sfx = Object.keys(map).length
    ? `  CONFIG.sfx = ${JSON.stringify(map).replace(/,/g, ', ')};\n` : '';
  return `
  /* ---- the house sound kit, from ${KIT_DIR}/ (tools/lab/cut-kit.mjs).
     Injected by tools/build/build.mjs; Sound.ui(id) plays it, and
     Sound.clip(key) for a key the manifest maps in CONFIG.sfx. ---- */
  CONFIG.kit = {
${meta.join(',\n')}
  };
${sfx}  (function (to, from) { for (var k in from) to[k] = from[k]; })(ASSETS.sounds, {
${entries.join(',\n')}
  });

`;
}

/*
  The game's own name, handed to the page as CONFIG.slug — web target only.

  It is what makes a key belong to ONE game: the split site build serves the
  thirteen from one origin, so `Store` scopes "bestScore" with it (see
  packages/engine/engine.js) and packages/webshell/levels.js scopes the
  progression it writes under `prog:<slug>`. A playable is alone in its own
  origin and never needs it.
*/
function slugJs(slug) {
  if (!slug) return '';
  return `
  /* ---- web target: the game's own name. Injected by
     tools/build/build.mjs --target=web; Store and the level map scope their
     keys with it, so the thirteen do not share one origin's storage. ---- */
  CONFIG.slug = ${JSON.stringify(slug)};

`;
}

/*
  The manifest's `web` block, handed to the page as CONFIG.web. It is what
  packages/webshell reads for its wording (`copy`, one flat set or one per
  language) and its default language (`lang`) — so a game is translated in the
  manifest, next to the site copy, and never in a second place.
*/
/* THE CAST'S `desc` IS FOR THE IMAGE MODEL, not the player: it is the line
   tools/lab/cast-sheets.mjs writes each portrait's prompt from, 120 of them,
   ~30 KB the page would carry and never read. The name, the age, the gender
   and the lore stay — those are what the barracks prints on a card's back. */
function shippedWeb(web) {
  /* THE ECONOMY'S TWO RATES, derived from the reference round and never
     typed (tools/lib/economy.mjs). `roundScore` is only the input. */
  if (web.meta) {
    const { roundScore, ...meta } = web.meta;
    web = { ...web, meta: { ...meta, ...derivedRates(web) } };
  }
  const army = web.army;
  if (!army || !Array.isArray(army.cast)) return web;
  const cast = army.cast.map((c) => {
    const { desc, ...kept } = c;
    return kept;
  });
  return { ...web, army: { ...army, cast } };
}

function webConfigJs(manifest) {
  const web = manifest && manifest.web && shippedWeb(manifest.web);
  if (!web || typeof web !== 'object') return '';
  return `
  /* ---- web target: the manifest's own web block. Injected by
     tools/build/build.mjs --target=web; packages/webshell reads it. ---- */
  CONFIG.web = (function (into, from) {
    into = into || {};
    for (var k in from) if (from.hasOwnProperty(k)) into[k] = from[k];
    return into;
  })(CONFIG.web, ${JSON.stringify(web, null, 2).split('\n').join('\n  ')});

`;
}

/*
  THE FULL-LENGTH BED — web target only.

  A playable is one file an ad network downloads before it can show anything,
  so its music is a SHORT CUT of the track, embedded in ASSETS like every
  other asset it needs. The web target is a page whose assets are FILES —
  fetched on demand and cached — so a game whose bed is a long track names
  that track in its manifest and the web build ships the whole of it instead:

    "web": { "music": "arcider.mp3" }    // assets/audio/music/embed/arcider.mp3

  Same track both times; what changes is how much of it travels. The motor
  plays a WINDOW of whatever it is handed (`Music.play`, see docs/ENGINE.md),
  which is how one three-minute file becomes a bed per biome and a quiet,
  slower one for the menus — none of which a playable has any use for, having
  neither levels nor a menu.

  `assets/audio/music/embed/` is the shipping cut and the build NEVER encodes
  it — the same contract as assets/image/embed/, assets/motor/font/ and
  assets/audio/sfx/: a committed, ready-to-ship input rather than a build
  output, so `tools/update.mjs` stays fast and a rebuild cannot silently
  re-compress the music. `assets/audio/music/` itself holds the masters, which
  ship nowhere; one ffmpeg line is the whole pipeline:

    ffmpeg -i assets/audio/music/<slug>.mp3 -ac 1 -ar 44100 -b:a 64k \
           assets/audio/music/embed/<slug>.mp3

  A game that names nothing keeps the cut its own ASSETS holds on every
  target, which is the twelve others.

  A game with ONE BED PER BIOME names a table instead, ASSETS key to file:

    "web": { "music": { "music": "chainring-glacier.mp3",
                        "musicNova": "chainring-nova.mp3", … } }

  `music` replaces the embedded cut as above; every other key is ADDED to
  ASSETS.sounds next to it, and a `music<Name>` key is a bed the motor decodes
  only when a section names it as its `track` (Sound.load, packages/engine).
*/
const MUSIC_DIR = 'assets/audio/music/embed';

// The key is written both ways across the thirteen — `music:` and `"music":`.
const MUSIC_KEY = /(\bmusic"?\s*:\s*)"data:audio\/mpeg;base64,[A-Za-z0-9+/=]+"/;

/* The long track REPLACES the game's own ASSETS entry rather than being
   appended as an assignment: an assignment would leave the short cut in the
   source, and the split build would then write — and the site would then
   carry — a second music file nothing ever fetches. */
async function webMusic(configSrc, manifest) {
  const spec = manifest && manifest.web && manifest.web.music;
  if (!spec) return configSrc;
  const table = typeof spec === 'string' ? { music: spec } : spec;
  if (!table.music) {
    throw new Error(`${manifest.slug}: web.music must name a "music" track, the one that replaces the embedded cut`);
  }
  const uris = {};
  for (const [key, name] of Object.entries(table)) {
    if (!/^music(?:[A-Z0-9]\w*)?$/.test(key)) {
      throw new Error(`${manifest.slug}: web.music key "${key}" must be "music" or "music<Name>"`);
    }
    if (!/^[\w.-]+\.mp3$/.test(name)) {
      throw new Error(`${manifest.slug}: web.music "${name}" must name an .mp3 of ${MUSIC_DIR}/`);
    }
    const file = path.posix.join(MUSIC_DIR, name);
    let buf;
    try {
      buf = await readBin(file);
    } catch {
      throw new Error(
        `${manifest.slug}: web.music names ${file}, which is not there. Cut it from the master:\n` +
        `  ffmpeg -i assets/audio/music/${name} -ac 1 -ar 44100 -b:a 64k ${file}`);
    }
    uris[key] = `data:audio/mpeg;base64,${buf.toString('base64')}`;
  }
  if (!MUSIC_KEY.test(configSrc)) {
    throw new Error(`${manifest.slug}: web.music is set, but ASSETS.sounds has no embedded "music" entry to replace`);
  }
  const extra = Object.keys(uris).filter(k => k !== 'music')
    .map(k => `,\n      ${k}: "${uris[k]}"`).join('');
  /* `CONFIG.music.cut` is the playable's window INSIDE its short cut — the
     cut minus the pre-roll its seam fades in over (docs/MUSIC.md, The seam).
     The whole track has no such offset, so the field goes with the cut. */
  const dropCut = '\n  if (CONFIG.music) delete CONFIG.music.cut;   // web.music: the whole track ships\n';
  return configSrc.replace(MUSIC_KEY, (m, pre) => `${pre}"${uris.music}"${extra}`) + dropCut;
}

/*
  THE GAMEPIX SDK — --dest=gamepix only.

  The portal's SDK is a script of theirs, loaded from their host, and their
  guide asks for three things in this order: the config, the SDK, the game.
  The config asks for the MANUAL lifecycle, so the game says itself when it is
  loading, loaded and started (packages/platform/gamepix.js) rather than the
  SDK guessing all three the moment it loads.

  It goes into the page BEFORE the motor is poured in, while `</head>` is
  still the one the page wrote: the assembled document holds every script of
  the game, and any of them may spell that tag in a string.

  A script that fails to load (a blocker, no network) does not stop the page:
  the adapter finds no `window.GamePix` and the game plays as the web build.
*/
const GAMEPIX_SDK = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';

/* A portal refuses any outbound link, and its review reads the code. The
   playable's store links (CONFIG.storeUrl) are already dead on a portal —
   no CTA bar, Ad.openStore a no-op — so the URLs are emptied in the shipped
   file rather than left for a reviewer to find. */
function portalNoStoreUrl(config) {
  return config.replace(/(\b(?:ios|android|fallback)\s*:\s*)"https?:\/\/[^"]*"/g, '$1""');
}

function gamepixHead(page, where) {
  if (page.split('</head>').length !== 2) throw new Error(`${where}: expected exactly one </head>`);
  return page.replace('</head>', () =>
    `<!-- GamePix SDK: the config, then the SDK, then the game (tools/build/build.mjs, gamepixHead). -->\n` +
    `<script>window.GamePixConfig = { lifecycle: "manual" };</script>\n` +
    `<script src="${GAMEPIX_SDK}"></script>\n</head>`);
}

/*
  THE POKI SDK — --dest=poki only.

  Poki's HTML5 guide asks for its script in the <head>, in front of the game;
  the game then calls PokiSDK.init() itself (packages/platform/poki.js). Same
  placement rule as gamepixHead, for the same reason. A blocked script leaves
  no `window.PokiSDK` and the game plays as the web build, which is what Poki
  asks of a game under an ad blocker.
*/
const POKI_SDK = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';

function pokiHead(page, where) {
  if (page.split('</head>').length !== 2) throw new Error(`${where}: expected exactly one </head>`);
  return page.replace('</head>', () =>
    `<!-- Poki SDK, in front of the game (tools/build/build.mjs, pokiHead). -->\n` +
    `<script src="${POKI_SDK}"></script>\n</head>`);
}

/*
  THE CRAZYGAMES SDK — --dest=crazygames only.

  The HTML5 SDK v3 is one script in the <head>, in front of the game, which
  then calls `await CrazyGames.SDK.init()` itself
  (packages/platform/crazygames.js). Same placement rule as gamepixHead, for
  the same reason. A blocked script leaves no `window.CrazyGames` and the
  game plays as the web build.
*/
const CRAZYGAMES_SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function crazygamesHead(page, where) {
  if (page.split('</head>').length !== 2) throw new Error(`${where}: expected exactly one </head>`);
  return page.replace('</head>', () =>
    `<!-- CrazyGames SDK v3, in front of the game (tools/build/build.mjs, crazygamesHead). -->\n` +
    `<script src="${CRAZYGAMES_SDK}"></script>\n</head>`);
}

function webDress(html, menuCss, menuJs) {
  let out = withWebHandle(html);
  out = out.replace('</style>', '\n/* ---- web: menu ---- */\n' + menuCss + '\n</style>');

  const close = out.lastIndexOf('</body>');
  if (close < 0) throw new Error('page.html: no </body>');
  return out.slice(0, close) + '<script>\n' + menuJs + '</script>\n' + out.slice(close);
}

async function sourcesOf(unit) {
  const dir = unit.dir;
  const [page, skin, gameJs] = await Promise.all([
    read(path.join(dir, 'page.html')),
    read(path.join(dir, 'skin.css')),
    read(path.join(dir, 'game.js'))
  ]);
  for (const token of ['{{MOTOR_CSS}}', '{{SKIN_CSS}}', '{{SCRIPT}}']) {
    if (!page.includes(token)) throw new Error(`${dir}/page.html: missing ${token}`);
  }
  const { config, game } = splitGameJs(gameJs, `${dir}/game.js`);
  return { page, skin, config, game };
}

function assemble(src, motor, webCfg) {
  // The motor sits between the game's own two halves: CONFIG and ASSETS are read
  // by the engine, and section 6 calls into the shell the engine set up.
  const script = motor.scriptOpen + src.config + webCfg + motor.engine + motor.platform +
                 motor.shell + src.game + motor.bootstrap + motor.scriptClose;

  return src.page
    .replace('{{MOTOR_CSS}}', () => motor.motorCss)
    .replace('{{SKIN_CSS}}', () => src.skin)
    .replace('{{SCRIPT}}', () => script);
}

/* ── the split web build ──────────────────────────────────────────────────

   Everything above ships one document. The site ships a folder, for one
   reason: the motor is the same ~110 KB in every game, and a visitor who
   opens a second game should not download it twice.

   The four scripts are the very sections the single file concatenates, in the
   very same order — they simply run at global scope instead of inside one
   IIFE, which is the only difference between the two builds and the reason a
   game needs no change to be split:

     <slug>/config.<h>.js   sections 1 + 2 — CONFIG and ASSETS
     engine.<h>.js          sections 3 + 4 + 5 — the motor            (shared)
     <slug>/game.<h>.js     section 6 — the game
     boot.<h>.js            section 7 + the web handle + the menu     (shared)

   The stylesheets keep the single file's cascade exactly: motor + frame-web
   first, then the game's SKIN inline, then the menu.
   ------------------------------------------------------------------------- */

const STRICT = '"use strict";\n';

// The file extension for an embedded asset's MIME type. An unknown type is a
// build error, not a guess: a wrong extension is served with a wrong header.
const ASSET_EXT = {
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'weba',
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/svg+xml': 'svg', 'font/woff2': 'woff2'
};

// `key: "data:<mime>;base64,<data>"` — the shape every ASSETS entry has. The
// key is captured only to name the file readably; the hash is what makes the
// name unique and immutably cacheable.
const DATA_URI = /((?:"?([A-Za-z0-9_$-]+)"?\s*:\s*)?)"data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)"/g;

function externalizeAssets(js, where) {
  const files = new Map();
  const out = js.replace(DATA_URI, (m, pre, key, mime, b64) => {
    const ext = ASSET_EXT[mime];
    if (!ext) throw new Error(`${where}: no file extension known for "${mime}" — add it to ASSET_EXT`);
    const buf = Buffer.from(b64, 'base64');
    const name = `${key || 'asset'}.${hash(buf)}.${ext}`;
    files.set(name, buf);
    return `${pre}"assets/${name}"`;
  });

  /* A `"data:` left in the text is either an asset the pattern above missed —
     which would ship a base64 blob inside the JS and defeat the whole split —
     or a placeholder in a comment: a game documents a clip it does not embed
     with `// pop: "data:audio/mpeg;base64,SUQz…"`. The payload length tells
     them apart, an asset being thousands of characters long. */
  const left = /"data:[^"]{200,}"/.exec(out);
  if (left) throw new Error(`${where}: a data URI survived the split — ${left[0].slice(0, 60)}…`);
  return { js: out, files };
}

function splitPage(page, skin, refs) {
  if (page.split('<style>').length !== 2) throw new Error('page.html: expected exactly one <style> block');

  let html = page
    .replace('{{MOTOR_CSS}}', '')
    .replace('{{SKIN_CSS}}', () => skin)
    .replace('<style>', `<link rel="stylesheet" href="${refs.engineCss}">\n<style>`)
    .replace('</style>', `</style>\n<link rel="stylesheet" href="${refs.menuCss}">` +
      (refs.frontCss ? `\n<link rel="stylesheet" href="${refs.frontCss}">` : '') +
      (refs.themeCss ? `\n<link rel="stylesheet" id="th-ship" href="${refs.themeCss}">` : '') +
      (refs.themeExtra ? `\n<style id="th-ship-extra">\n${refs.themeExtra}\n</style>` : ''));

  const tags = [refs.configJs, refs.engineJs, refs.gameJs, refs.bootJs, refs.frontJs]
    .filter(Boolean)
    .map((src) => `<script src="${src}"></script>`)
    .join('\n');

  // script-close.js closes the document in the single-file build; here the
  // tail is ours, so it has to close it too.
  return html.replace('{{SCRIPT}}', () => tags + '\n</body>\n</html>\n');
}

/*
  THE FRONTS — a game's home, its level selection and its score screen, and
  the buttons and the navigation between them (docs/FRONTS.md).

  A game loads with ONE front. Every game with a `web` block gets the default
  one, DEFAULT_FRONT, and writes nothing for it: its manifest names a front
  only to ask for another (`web.front`). "village" is the web layer's own, the
  painted hub with the shell's band and forking road
  (packages/webshell/village.js); any other name is a PACKAGE, listed here,
  and its files reach ONLY the games that load with it — appended after the
  web layer in a single-file build, two more shared files beside
  `boot.<hash>.js` in the split one.

  WHAT A FRONT LOOKS LIKE IS ITS OWN `defaults.json`, and a game's
  `web.<front>` block holds only what that game changes: the two are merged
  here, field by field (an array is replaced whole), so the look is written
  once for every game instead of copied into each manifest.

  THE HOME IS A SECOND QUESTION, `web.home`. Absent, the front draws it (the
  casual front's buttons, with no title screen in front of them). "village"
  keeps the painted hub as the home, and the title screen's two seconds
  before it, under the same front — its buttons, its top bar, its level map
  and its score screen. That one value is the whole of the exception.

  The order of the lists is the load order. A front is written against the
  shell's published handles (`__VIEW__`, `__DOORS__`, `__LEVELS__`…) and the
  shell knows no front by name.
*/
const DEFAULT_FRONT = 'casual';
const FRONTS = {
  casual: {
    dir: 'packages/front-casual',
    defaults: 'defaults.json',
    css: ['kit.css', 'topbar.css', 'menu.css', 'toy.css', 'stages.css', 'board.css', 'end.css'],
    js: ['core.js', 'topbar.js', 'menu.js', 'toy.js', 'stages.js', 'boardgen.js', 'board.js', 'end.js', 'boot.js']
  }
};

async function frontParts() {
  const out = {};
  for (const [name, f] of Object.entries(FRONTS)) {
    const css = [], js = [];
    for (const file of f.css) css.push(await read(`${f.dir}/${file}`));
    for (const file of f.js) js.push(await read(`${f.dir}/${file}`));
    out[name] = { css: css.join('\n'), js: js.join('\n') };
  }
  return out;
}

/* Which package a game loads with, or null for the web layer's own village
   and for a unit with no web block (the template). `resolveFront` has written
   the name by then, so the default needs no second rule here. */
function frontOf(manifest) {
  const name = manifest && manifest.web && manifest.web.front;
  return name && name !== 'village' ? name : null;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepMerge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  return out;
}

/* A theme's own two numbers the library does not carry: the shade under an
   islet and how far a piece of its cover may be turned (a cloud lit from
   above stays near level, a nebula has no up). The fog is the cloud set's. */
const MAP_THEMES = {
  sky: { shade: '10,40,90', spin: 9 },
  space: { shade: '0,0,24', spin: 180 },
  lava: { shade: '40,6,0', spin: 9 },
  sea: { shade: '0,40,70', spin: 9 }
};

/* WHAT A GAME'S BOARD STANDS ON, READ OFF THE MAP LIBRARY. Each game's theme,
   ground, five islets, summit, cloud set and floater sheets are recorded once,
   in assets/image/map/islets.json (lab/islet-library.html, checked by
   `node tools/lab/islets.mjs check`); this turns that record into the
   `stages.map` block the board reads, so no manifest repeats it. Null for a
   game the library does not list. */
let mapLibrary = null;
async function libraryMap(slug, where) {
  if (!mapLibrary) mapLibrary = JSON.parse(await read(`${MAP_DIR}/islets.json`));
  const g = mapLibrary.games && mapLibrary.games[slug];
  if (!g) return null;
  const theme = g.theme, th = MAP_THEMES[theme];
  if (!th) throw new Error(`${where}: ${MAP_DIR}/islets.json gives "${slug}" the theme "${theme}", which the builder does not know`);
  /* the ground, the clouds and the floaters are the theme's own family; an
     islet may come from another, written family/name as in the lab */
  const own = (id, mid) => {
    const head = `${theme}-${mid}`;
    if (id !== head && !id.startsWith(head + '-')) throw new Error(`${where}: "${id}" is not a ${mid} of the theme "${theme}" (${MAP_DIR}/islets.json)`);
    return id.slice(head.length + 1);
  };
  const isle = (id) => {
    const fam = id.slice(0, id.indexOf('-')), name = id.slice(fam.length + 1);
    return fam === theme ? name : `${fam}/${name}`;
  };
  const cloud = (mapLibrary.clouds || []).find((c) => c.id === g.clouds);
  if (!cloud) throw new Error(`${where}: no cloud set "${g.clouds}" in ${MAP_DIR}/islets.json`);
  const floats = {};
  for (const id of g.floats || []) {
    const f = (mapLibrary.floats || []).find((x) => x.id === id);
    if (!f) throw new Error(`${where}: no floater sheet "${id}" in ${MAP_DIR}/islets.json`);
    floats[own(id, 'float')] = f.count;
  }
  return {
    theme,
    ground: own(g.ground, 'background'),
    islets: g.islets.map(isle),
    summit: isle(g.summit),
    cloud: g.clouds.slice(theme.length + 1),
    clouds: cloud.count,
    fog: cloud.fog,
    shade: th.shade,
    spin: th.spin,
    floats
  };
}

/* Called once per manifest (manifestOf): names the front the game loads with
   and writes its resolved settings back into `web`, which is what the page
   is handed as CONFIG.web and what the map's library is shipped from. */
const frontDefaults = {};
async function resolveFront(m, slug, where) {
  const web = m.web;
  if (!web || typeof web !== 'object') return;
  const name = web.front || DEFAULT_FRONT;
  if (web.home != null && web.home !== 'village') {
    throw new Error(`${where}: web.home "${web.home}" — the one value is "village" (absent: the front's own home)`);
  }
  if (web.home === 'village' && !(web.village && Array.isArray(web.village.houses) && web.village.houses.length)) {
    throw new Error(`${where}: web.home is "village" and web.village places no house`);
  }
  if (name === 'village') return;
  const f = FRONTS[name];
  if (!f) throw new Error(`${where}: web.front "${name}" is not a front (village, ${Object.keys(FRONTS).join(', ')})`);
  web.front = name;
  if (!f.defaults) return;
  if (!frontDefaults[name]) frontDefaults[name] = JSON.parse(await read(`${f.dir}/${f.defaults}`));
  const own = web[name] || {};
  const spec = deepMerge(frontDefaults[name], own);
  if (name === 'casual' && spec.stages && spec.stages.layout === 'board') {
    const lib = await libraryMap(slug, where);
    const map = lib || (own.stages && own.stages.map) ? deepMerge(lib || {}, (own.stages && own.stages.map) || {}) : null;
    if (map) spec.stages.map = map;
    else if (own.stages && own.stages.layout === 'board') {
      throw new Error(`${where}: web.casual.stages.layout is "board" and no map is named — list the game in ${MAP_DIR}/islets.json or write web.casual.stages.map`);
    } else {
      /* a game the map library does not list yet: its levels as cards */
      spec.stages.layout = 'cards';
      delete spec.stages.map;
    }
  }
  web[name] = spec;
}

/*
  The shared half of the split build, hashed by content: the same bytes for
  every game in the run, written once, cached forever by the visitor.
*/
function sharedFiles(motor, web, fronts, themes) {
  const engineCss = motor.motorCss;
  const menuCss = web.css;
  const engineJs = STRICT + motor.engine + motor.platform + motor.shell;
  const bootJs = STRICT + withWebHandle(motor.bootstrap) + '\n' + web.js;

  const out = {
    'engine.css': { body: engineCss, name: `engine.${hash(engineCss)}.css` },
    'menu.css':   { body: menuCss,   name: `menu.${hash(menuCss)}.css` },
    'engine.js':  { body: engineJs,  name: `engine.${hash(engineJs)}.js` },
    'boot.js':    { body: bootJs,    name: `boot.${hash(bootJs)}.js` }
  };
  /* one pair per front, linked only from the games that name it */
  for (const [name, f] of Object.entries(fronts || {})) {
    const js = STRICT + f.js;
    out[`front-${name}.css`] = { body: f.css, name: `front-${name}.${hash(f.css)}.css` };
    out[`front-${name}.js`] = { body: js, name: `front-${name}.${hash(js)}.js` };
  }
  /* one stylesheet per theme, linked only from the games that wear it */
  for (const [key, css] of Object.entries(themes || {})) {
    out[`theme-${key}.css`] = { body: css, name: `theme-${key}.${hash(css)}.css` };
  }
  return out;
}

async function writeSplit(unit, src, webCfg, shared, font, front, theme) {
  const dir = path.join(OUT_DIR, unit.name);
  const abs = path.join(ROOT, dir);

  const { js: configJs, files } = externalizeAssets(src.config + webCfg, `${unit.dir}/game.js`);
  const configBody = STRICT + configJs;
  const gameBody = STRICT + src.game;
  const configName = `config.${hash(configBody)}.js`;
  const gameName = `game.${hash(gameBody)}.js`;

  const html = splitPage(src.page, src.skin, {
    engineCss: '../' + shared['engine.css'].name,
    menuCss: '../' + shared['menu.css'].name,
    engineJs: '../' + shared['engine.js'].name,
    bootJs: '../' + shared['boot.js'].name,
    frontCss: front ? '../' + shared[`front-${front}.css`].name : null,
    frontJs: front ? '../' + shared[`front-${front}.js`].name : null,
    themeCss: theme ? '../' + shared[`theme-${theme.key}.css`].name : null,
    themeExtra: theme ? theme.extra : '',
    configJs: configName,
    gameJs: gameName
  });

  await mkdir(path.join(abs, 'assets'), { recursive: true });
  await writeFile(path.join(abs, 'index.html'), html);
  await writeFile(path.join(abs, configName), configBody);
  await writeFile(path.join(abs, gameName), gameBody);
  for (const [name, buf] of files) await writeFile(path.join(abs, 'assets', name), buf);
  if (font && font.file) await writeFile(path.join(abs, 'assets', font.file.name), font.file.buf);

  const bytes = html.length + configBody.length + gameBody.length +
                [...files.values()].reduce((n, b) => n + b.length, 0) +
                (font && font.file ? font.file.buf.length : 0);
  return { dir, bytes, assets: files.size + (font && font.file ? 1 : 0) };
}

// Where the two texts first disagree, in human terms.
function firstDifference(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  const line = a.slice(0, i).split('\n').length;
  return { line, expected: JSON.stringify(b.slice(i, i + 60)), got: JSON.stringify(a.slice(i, i + 60)) };
}

async function main() {
  const motor = await loadMotor();
  const list = units();
  if (list.length === 0) {
    console.error('nothing extracted yet — run tools/build/extract.mjs first');
    process.exit(1);
  }

  // the web target ships a layer of its own; load it once for the run.
  /* The web layer is six files and the ORDER IS THE CONTRACT, because each
     one publishes the handle the next reads:

       view.js    window.__VIEW__   — what a screen is, what a modal is, and
                                      the stack both live in. First, because
                                      every file below defines a view or opens
                                      a card through it
       levels.js  window.__LEVELS__ — the map, and the bands meta.js collects
       meta.js    window.__META__   — the wallet, and the map's result filter
                                      runs AFTER the level layer's, so the
                                      stars it reads are the level's
       album.js   window.__ALBUM__  — the collection, the machine, the shop
       daily.js   window.__DAILY__  — the strip on the title screen
       army.js    window.__ARMY__   — the roster, the infirmary, the prison and
                                      the recruiting tent, for a game that
                                      declares `web.army`. After meta.js, whose
                                      save it writes through and whose wallet it
                                      spends, and BEFORE menu.js and village.js,
                                      which list its four doors
       codex.js   window.__CODEX__  — every card of a game that publishes
                                      `Game.codex`, as a collection. Before
                                      menu.js and village.js, which list its
                                      door and its word
       loadout.js window.__LOADOUT__ — the card a game that publishes
                                      `Game.loadout` asks before a level
                                      starts (levels.js, play). Read at the
                                      click, so its place only follows codex.js
       guide.js   window.__GUIDE__  — every rule of a game that publishes
                                      `Game.guide`, as a book of pages. Before
                                      menu.js, whose Help card opens it
       menu.js    mounts all six, and publishes the actions of the doors
       doors.js   window.__DOORS__  — what waits behind a door, its word and
                                      its tap, for whichever FRONT draws the
                                      home. After menu.js, before any front
       village.js window.__VILLAGE__ — the front door as a place, for a game
                                      that declares `web.village`. After
                                      menu.js, because it stands on it: it reads
                                      the doors that file publishes and puts
                                      the list it drew away
       dev.js     the DEV view the band's pill opens, on a local machine only.
                                      LAST, because it lists what every layer
                                      above registered with W.Dev.entry

     The stylesheets follow the same order for the same reason: view.css holds
     the base every card and every band is drawn on, and meta.css re-cuts the
     map's header, so it has to come after levels.css. */
  const web = WEBISH
    ? {
        css: await read('packages/webshell/view.css') + '\n' +
             await read('packages/webshell/menu.css') + '\n' +
             await read('packages/webshell/levels.css') + '\n' +
             await read('packages/webshell/meta.css') + '\n' +
             await read('packages/webshell/tower.css') + '\n' +
             await read('packages/webshell/army.css') + '\n' +
             await read('packages/webshell/codex.css') + '\n' +
             await read('packages/webshell/loadout.css') + '\n' +
             await read('packages/webshell/guide.css') + '\n' +
             await read('packages/webshell/village.css') + '\n' +
             await read('packages/webshell/dev.css'),
        js: await read('packages/webshell/view.js') + '\n' +
            await read('packages/webshell/levels.js') + '\n' +
            await read('packages/webshell/meta.js') + '\n' +
            await read('packages/webshell/tower.js') + '\n' +
            await read('packages/webshell/album.js') + '\n' +
            await read('packages/webshell/daily.js') + '\n' +
            await read('packages/webshell/army.js') + '\n' +
            await read('packages/webshell/codex.js') + '\n' +
            await read('packages/webshell/loadout.js') + '\n' +
            await read('packages/webshell/guide.js') + '\n' +
            await read('packages/webshell/menu.js') + '\n' +
            await read('packages/webshell/doors.js') + '\n' +
            await read('packages/webshell/village.js') + '\n' +
            await read('packages/webshell/dev.js')
      }
    : null;

  // The split build shares its motor between games, so the folder is rebuilt
  // whole: a stale engine.<hash>.js nobody links is worse than a slow build.
  const fronts = WEBISH ? await frontParts() : null;
  const themes = WEBISH ? await themeParts() : null;
  const shared = SPLIT ? sharedFiles(motor, web, fronts, themes) : null;
  if (SPLIT && !only) await rm(path.join(ROOT, OUT_DIR), { recursive: true, force: true, maxRetries: 5 });
  if (SPLIT) {
    await mkdir(path.join(ROOT, OUT_DIR), { recursive: true });
    for (const part of Object.values(shared)) {
      await writeFile(path.join(ROOT, OUT_DIR, part.name), part.body);
    }
  }

  let bad = 0;
  let skipped = [];
  for (const unit of list) {
    const manifest = await manifestOf(unit);
    if (!wantsTarget(manifest)) {
      skipped.push(`${unit.name} (targets: ${manifest.targets.join(' ')})`);
      continue;
    }
    if (DIST_TARGET && unit.template && !(LAB && SPLIT)) continue;   // the template ships nowhere

    const src = await sourcesOf(unit);
    /* the package this game's front is drawn by, when it is one (THE FRONTS) */
    const front = WEBISH ? frontOf(manifest) : null;
    /* the interface theme it wears, when it names one (THE THEMES) */
    const theme = WEBISH ? await themeOf(manifest, unit.name) : null;

    /* All of these are appended to the game's own CONFIG/ASSETS half, so they
       are read by the engine on the same pass as the rest of it, and the split
       build externalizes their assets along with the game's own. The artwork,
       the studio signature and the sound kit go to every target (minus the
       desk background and the shell's own roles, which are web-only); the
       manifest's web block only to the web. The
       template is a build unit with no slug, so it gets neither of those two. */
    const artCfg = await gameArt(unit.template ? null : unit.name, WEBISH);
    const webCfg = artCfg + await brandJs(manifest) + await kitJs(WEBISH, manifest, src.config) +
      (WEBISH ? slugJs(unit.template ? null : unit.name) + webConfigJs(manifest) +
                await shellArtJs(manifest) + (theme ? theme.js : '') +
                await towerArtJs(manifest, unit.name, `games/${unit.name}/manifest.json`) +
                (front ? await mapArtJs(manifest, `games/${unit.name}/manifest.json`) : '') : '');
    // The web target's own bed, swapped into the game's ASSETS in place of the
    // short cut a playable ships (THE FULL-LENGTH BED, above).
    if (WEBISH) src.config = await webMusic(src.config, manifest);

    /* The typeface is a web-target default, so it goes in front of the SKIN
       rather than into the shared stylesheet: one family per game, and the
       game keeps the last word on every rule it brings. */
    const font = WEBISH
      ? await gameFont(manifest, SPLIT ? 'file' : 'inline')
      : { css: '', file: null };
    if (font.css) src.skin = font.css + src.skin;

    // The portal's SDK, in front of the game's own script (THE GAMEPIX SDK).
    if (dest === 'gamepix') src.page = gamepixHead(src.page, `${unit.dir}/page.html`);
    if (dest === 'poki') src.page = pokiHead(src.page, `${unit.dir}/page.html`);
    if (dest === 'crazygames') src.page = crazygamesHead(src.page, `${unit.dir}/page.html`);
    if (dest === 'gamepix' || dest === 'poki' || dest === 'crazygames') src.config = portalNoStoreUrl(src.config);

    if (SPLIT) {
      const w = await writeSplit(unit, src, webCfg, shared, font, front, theme);
      console.log(`web   ${w.dir}/  (${(w.bytes / 1024).toFixed(0)} KB, ${w.assets} assets)`);
      continue;
    }

    let out = unit.out;
    let html = assemble(src, motor, webCfg);

    // The web build is dressed with the menu and written under dist/.
    if (DIST_TARGET) {
      const themeCss = theme ? '\n/* ---- web: theme ---- */\n' + themes[theme.key] + (theme.extra ? '\n' + theme.extra : '') : '';
      html = front
        ? webDress(html, web.css + '\n' + fronts[front].css + themeCss, web.js + '\n' + fronts[front].js)
        : webDress(html, web.css + themeCss, web.js);
      out = path.join(OUT_DIR, unit.name, 'index.html');
      await mkdir(path.join(ROOT, path.dirname(out)), { recursive: true });
      await writeFile(path.join(ROOT, out), html);
      console.log(`${target} ${out}  (${(html.length / 1024).toFixed(0)} KB)`);
      continue;
    }

    if (CHECK) {
      const current = existsSync(path.join(ROOT, out)) ? await read(out) : null;
      /* THE SCRIPT MUST PARSE. Matching its sources byte for byte says nothing
         about whether the sources are JavaScript: a statement deleted under a
         bare `if (…)` left a game that could not run, and every check passed
         (spinshock's `mend`, 2026-10). Compiled, never run. */
      const syntax = scriptError(html);
      if (syntax) {
        bad++;
        console.log(`SYNTAX ${out}  ${syntax}`);
      } else if (current === html) {
        console.log(`OK    ${out}  (${(html.length / 1024).toFixed(0)} KB)`);
      } else if (current === null) {
        bad++;
        console.log(`MISSING ${out}`);
      } else {
        bad++;
        const d = firstDifference(html, current);
        console.log(`DIFF  ${out}  first at line ${d.line}`);
        console.log(`        committed: ${d.expected}`);
        console.log(`        rebuilt:   ${d.got}`);
      }
    } else {
      await writeFile(path.join(ROOT, out), html);
      console.log(`built ${out}  (${(html.length / 1024).toFixed(0)} KB)`);
    }
  }

  if (skipped.length) console.log(`skipped: ${skipped.join(', ')}`);

  if (SPLIT) {
    const names = Object.values(shared).map((p) => p.name).join(' ');
    console.log(`shared: ${names}`);
    console.log(`\nServe the site with:  node tools/lab/serve-site.mjs`);
    return;
  }
  if (DIST_TARGET) {
    if (dest === 'itch') console.log(`\nPush one with:  node tools/publish/deploy-itch.mjs --game=<slug>`);
    if (dest === 'gamepix') console.log(`\nZip one for the upload with:  make gamepix GAME=<slug>`);
    if (dest === 'poki') console.log(`\nZip one for the upload with:  make poki GAME=<slug>`);
    if (dest === 'crazygames') console.log(`\nZip one for the upload with:  make crazygames GAME=<slug>`);
    if (target === 'android') console.log(`\nWrap one with:  node tools/publish/gen-native.mjs <slug>`);
    return;
  }

  if (CHECK) {
    const built = list.length - skipped.length;
    if (bad === 0) console.log(`\nAll ${built} units rebuild byte-identically.`);
    else console.log(`\n${bad} of ${built} units differ from their sources.`);
    process.exit(bad ? 1 : 0);
  }
}

// The first inline script of a page that does not compile, as "line n: message".
function scriptError(html) {
  const re = /<script>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) {
    try { new vm.Script(m[1]); }
    catch (e) {
      const line = html.slice(0, m.index).split('\n').length + (e.stack.match(/:(\d+)\n/) || [0, 1])[1] - 1;
      return `line ~${line}: ${e.message}`;
    }
  }
  return null;
}

main().catch((err) => { console.error('build failed:', err.message); process.exit(1); });
