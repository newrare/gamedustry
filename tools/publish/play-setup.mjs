#!/usr/bin/env node
/*
  play-setup — a game set up in the Play Console, end to end, by driving the
  console's own forms in the browser play-browser.mjs opened.

    node tools/publish/play-browser.mjs open           (once; sign in by hand)
    node tools/publish/play-setup.mjs --game=orbinity
    node tools/publish/play-setup.mjs --game=orbinity --app=<console app id>   (app already created)
    node tools/publish/play-setup.mjs --game=orbinity --steps=content,category
    node tools/publish/play-setup.mjs --games=a,b,c                            (one after the other)

  The steps, in order, each one checked before the next starts:

    create    Accueil › Créer une application: name, package, Jeu, Sans frais,
              the two declarations.
    bundle    Tests internes › Créer une version: the signed .aab of
              `make android`, the release notes, Enregistrer et publier.
    listing   `play-push.mjs --game=<slug>` — the text, icon, feature graphic
              and screenshots through the API (the app exists now).
    content   Contenu de l'application, the ten declarations, each opened by
              its own address: privacy policy, ads (none), access (nothing
              restricted), content rating (IARC: a game, contact e-mail, the
              answers below), target audience (6 and up, Families policy, not
              Teacher Approved), data safety (nothing collected or shared, the
              Families badge), advertising ID (no), government (no), financial
              (none), health (none).
    category  Paramètres de la fiche Play Store: Jeu › the category of
              `itch.genre`, in the console's own French.

  The content rating answers "Non" to every question, except where RATING
  says otherwise for a game — and a game with any "Oui" stops at that step,
  since its follow-up questions are a judgement this script does not make.
  The answers and the age bands were settled with the user on 2026-11-15
  (see the Play listing desk). Nothing here sends anything for review or
  touches production: that, the testers and the closed test stay the
  person's.

  A step that does not land where it should stops the game with a
  screenshot in dist/play-setup/, and the run goes on with the next game —
  except the console's weekly cap on new apps ("limite hebdomadaire de
  création d'applis"): every create after it would fail the same way, so the
  run stops there and names the games it did not try.
*/

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page, evaluate, FIND } from './play-browser.mjs';
import { PLAY_CATEGORY } from './store-meta.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEV = process.env.PLAY_DEV_ID || '8314117354778024136';
const CONSOLE = `https://play.google.com/console/u/0/developers/${DEV}`;
const OUT = path.join(ROOT, 'dist', 'play-setup');
const CONTACT = 'contact@newrare.app';
const PRIVACY = 'https://newrare.app/privacy';
const AGES = ['6-8', '9-12', '13-15', '16-17', '18 ans et plus'];
/* The console's own names for the Play categories PLAY_CATEGORY maps to. */
const CAT_FR = { Arcade: 'Arcade', Puzzle: 'Réflexion', Card: 'Cartes', Strategy: 'Stratégie', Racing: 'Course', Music: 'Musique', 'Role Playing': 'Jeux de rôles' };
/* Content rating questions answered "Oui" per game, by the start of their
   section title. Anything listed makes the step stop for a person. */
const RATING = { grudgeon: ['Violence', 'Peur'] };
const STEPS = ['create', 'bundle', 'listing', 'content', 'category'];

const argv = process.argv.slice(2);
const arg = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=') || null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── the browser ────────────────────────────────────────────────────────────

let T = null;
async function tab() { if (!T) T = await page(); return T; }
const ev = async (js) => evaluate(await tab(), js);

async function goto(url) {
  const t = await tab();
  await t.send('Page.navigate', { url });
  await sleep(1000);
  await waitFor(`document.readyState === 'complete'`, 30000, 'page load');
  /* The console's own splash ("Chargement de la Google Play Console") can
     outlive the document's load by several seconds: wait it out too. */
  await waitFor(`!!document.body && !/Chargement de la Google Play Console|Loading Google Play Console/.test(document.body.innerText)`, 60000, 'the console splash to go');
  await sleep(3000);
}

async function waitFor(js, ms = 20000, what = js) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await ev(js)) return; } catch {}
    await sleep(500);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function url() { return (await ev('location.href')); }

async function clickText(text) {
  const r = await ev(`(function () { var el = ${FIND}(${JSON.stringify(text)}); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true; })()`);
  if (!r) throw new Error(`no control reading "${text}"`);
  await sleep(800);
}

async function press(css) {
  const r = await ev(`(function () { var el = document.querySelector(${JSON.stringify(css)}); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true; })()`);
  if (!r) throw new Error(`no element ${css}`);
  await sleep(800);
}

/* A step button, pressed once the console has enabled it. */
async function next(css = '[debug-id="next-button"]') {
  await waitFor(`(function () { var b = document.querySelector('${css}'); return !!b && !b.disabled; })()`, 15000, `${css} enabled`);
  await press(css);
}

/* A step button pressed until the page it leads to is there: the console
   sometimes swallows the first click while it is still validating the step
   (gearball sat on its legal step with the box ticked and Suivant live). */
async function advance(expect, what, css = '[debug-id="next-button"]') {
  for (let i = 0; i < 3; i++) {
    await next(css);
    try { await waitFor(expect, 8000, what); return; } catch {}
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function enabled(css) { return ev(`(function () { var b = document.querySelector(${JSON.stringify(css)}); return !!b && !b.disabled; })()`); }

/* A real mouse click — the console's dropdowns ignore a scripted click. */
async function tap(css, n = 0) {
  const t = await tab();
  const box = await ev(`(function () { var all = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(css)}))
    .filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    var el = all[${n}]; if (!el) return null; el.scrollIntoView({ block: 'center' });
    var r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!box) throw new Error(`no element ${css} #${n}`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await t.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }
  await sleep(800);
}

async function type(css, text) {
  const ok = await ev(`(function () { var el = document.querySelector(${JSON.stringify(css)}); if (!el) return false;
    el.scrollIntoView({ block: 'center' }); el.focus(); if (el.select) el.select(); return true; })()`);
  if (!ok) throw new Error(`no field ${css}`);
  await (await tab()).send('Input.insertText', { text });
  await sleep(300);
}

async function upload(css, file) {
  const t = await tab();
  const { root } = await t.send('DOM.getDocument', { depth: -1, pierce: true });
  const { nodeId } = await t.send('DOM.querySelector', { nodeId: root.nodeId, selector: css });
  if (!nodeId) throw new Error(`no file input ${css}`);
  await t.send('DOM.setFileInputFiles', { nodeId, files: [file] });
}

/* A radio or a checkbox, by the start of what it says. */
async function pick(kind, start, { exact = false, within = null } = {}) {
  const sel = kind === 'radio' ? 'material-radio' : 'material-checkbox';
  const r = await ev(`(function () {
    var want = ${JSON.stringify(start)}, exact = ${exact}, within = ${JSON.stringify(within)};
    var norm = function (s) { return (s || '').replace(/\\s+/g, ' ').trim(); };
    var all = Array.prototype.slice.call(document.querySelectorAll('${sel}')).filter(function (e) { return e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0; });
    if (within) all = all.filter(function (e) { var q = e.parentElement; for (var i = 0; i < 8 && q; i++, q = q.parentElement) if (norm(q.innerText).indexOf(within) >= 0) return true; return false; });
    var el = all.find(function (e) { var t = norm(e.innerText); return exact ? t === want : t.indexOf(want) === 0; });
    if (!el) return 'missing';
    var input = el.querySelector('input');
    if (input && input.checked) return 'already';
    el.scrollIntoView({ block: 'center' }); (input || el).click(); return 'ok'; })()`);
  if (r === 'missing') throw new Error(`no ${kind} "${start}"`);
  await sleep(500);
}

async function dialog(text) {
  return ev(`(function () { var b = Array.prototype.slice.call(document.querySelectorAll('button')).find(function (b) {
    return b.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(text)} && b.closest('[role=dialog],[aria-modal],.cdk-overlay-pane,material-dialog'); });
    if (!b) return false; b.click(); return true; })()`);
}

/* A declaration's own Enregistrer, then the "go to the overview?" dialog
   answered no. Saved is what the console's own toast says. */
async function save(css = '[debug-id="main-button"]') {
  /* Already saved as it stands (a step run again): the console leaves
     Enregistrer disabled when there is nothing to save. */
  try { await waitFor(`(function () { var b = document.querySelector('${css}'); return !!b && !b.disabled; })()`, 6000, 'Enregistrer enabled'); }
  catch { if (await ev(`!!document.querySelector('${css}')`)) return; throw new Error(`no ${css}`); }
  await press(css);
  await waitFor(`/enregistrée/.test(document.body.innerText)`, 20000, 'saved toast');
  await sleep(1000);
  await dialog('Pas maintenant');
}

async function shot(name) {
  mkdirSync(OUT, { recursive: true });
  const r = await (await tab()).send('Page.captureScreenshot', { format: 'png' });
  const f = path.join(OUT, `${name}.png`);
  writeFileSync(f, Buffer.from(r.data, 'base64'));
  return path.relative(ROOT, f);
}

// ── the steps ──────────────────────────────────────────────────────────────

/* The console refuses any new app past a weekly count it does not publish. */
class WeeklyLimit extends Error {}
const LIMIT_RE = 'limite hebdomadaire de création|weekly limit';

async function create(m) {
  await goto(`${CONSOLE}/create-new-app`);
  await waitFor(`!!document.querySelector('[debug-id="game-radio"]')`, 20000, 'the create form');
  await type('input[aria-label^="Nom de l"]', m.title);
  await type('input[aria-label="App package name"]', m.android.appId);
  await press('[debug-id="game-radio"]');
  await press('[debug-id="free-radio"]');
  await ev(`Array.prototype.slice.call(document.querySelectorAll('input[type=checkbox]')).forEach(function (e) { if (!e.checked) e.click(); })`);
  await sleep(800);
  await clickText('Créer une application');
  await waitFor(`/\\/app\\/\\d+\\//.test(location.href) || /déjà utilisé|already in use|existe déjà|${LIMIT_RE}/i.test(document.body ? document.body.innerText : '')`, 60000, 'the app to be created');
  /* The console navigates to the new app here, and document.body is null
     for a moment while it does: read it guarded. */
  if (await ev(`/${LIMIT_RE}/i.test(document.body ? document.body.innerText : '')`)) throw new WeeklyLimit('the console\'s weekly app creation limit is reached — try again later');
  const u = await url();
  const id = (/\/app\/(\d+)\//.exec(u) || [])[1];
  if (!id) throw new Error('the console refused the creation — the package name is probably taken');
  return id;
}

async function bundle(m, app) {
  const aab = path.join(ROOT, 'native', m.slug, 'android/app/build/outputs/bundle/release/app-release.aab');
  if (!existsSync(aab)) throw new Error(`no bundle — make android GAME=${m.slug}`);
  await goto(`${CONSOLE}/app/${app}/tracks/internal-testing`);
  await clickText('Créer une version');
  await waitFor(`!!document.querySelector('input[type=file][accept=".aab"]')`, 30000, 'the bundle drop zone');
  await upload('input[type=file][accept=".aab"]', aab);
  await waitFor(`(function () { var i = document.querySelector('input[aria-label="Nom de la version"]'); return !!i && i.value.length > 0; })()`, 180000, 'the bundle to be processed');
  const v = m.android.versionName;
  await type('textarea[aria-label="Notes de version"]', `<en-US>\nVersion ${v}.\n</en-US>\n<fr-FR>\nVersion ${v}.\n</fr-FR>`);
  await clickText('Suivant');
  await waitFor(`/\\/review/.test(location.href) && /Enregistrer et publier/.test(document.body.innerText)`, 30000, 'the release review');
  const errors = await ev(`(function () { var t = document.body.innerText; var m = /(\\d+) erreurs?/.exec(t); return m ? Number(m[1]) : 0; })()`);
  if (errors) throw new Error(`the release has ${errors} error(s)`);
  await clickText('Enregistrer et publier');
  await waitFor(`!!Array.prototype.slice.call(document.querySelectorAll('button')).find(function (b) { return /Enregistrer et publier/.test(b.innerText) && b.closest('[role=dialog],[aria-modal],.cdk-overlay-pane,material-dialog'); })`, 15000, 'the publish dialog');
  await dialog('Enregistrer et publier');
  await waitFor(`/tab=releases/.test(location.href) || /Accessible aux testeurs internes/.test(document.body.innerText)`, 60000, 'the release to be live');
}

function listing(m) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/publish/play-push.mjs'), `--game=${m.slug}`], { cwd: ROOT, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  if (r.status !== 0) throw new Error(out.trim().split('\n').pop());
  return out.trim().split('\n').pop().replace(/^OK\s+\S+\s+/, '');
}

async function content(m, app) {
  const A = `${CONSOLE}/app/${app}/app-content`;

  await goto(`${A}/privacy-policy`);
  await type('input[aria-label="URL des règles de confidentialité"]', PRIVACY);
  await save();

  await goto(`${A}/ads-declaration`);
  await pick('radio', "Non, mon application ne contient pas d'annonces");
  await save();

  await goto(`${A}/testing-credentials`);
  await pick('radio', 'Non Si un');
  await save();

  const todo = [];
  const r = await rating(m, A);
  if (r) todo.push(r);

  await goto(`${A}/target-audience-content`);
  /* The ESRB rating sets the youngest band the console lets you tick, and it
     says so over the bands: "inférieure à 9 ans" for Everyone 10+ (grudgeon),
     "à 13 ans" for Teen and up — or while the rating is missing, in which
     case the declaration waits for it and the others go on without it. */
  const floor = await ev(`(function () { var m = /inférieure\\s+à\\s+(\\d+)/.exec(document.body.innerText); return m ? Number(m[1]) : 0; })()`);
  const bands = AGES.filter((a) => { const lo = parseInt(a, 10); return !(lo < floor); });
  const capped = async () => floor >= 13;
  if (await capped()) {
    todo.push('target audience waits for the content rating (no band under 13 until it is below Teen) — rerun --steps=content once it is done');
  } else await audience();

  async function audience() {
  /* Every band ticked, and checked to be: grudgeon's form once came out of
     this loop with the two youngest bands unticked. */
  const unticked = () => ev(`(function () { var want = ${JSON.stringify(bands)};
    return want.filter(function (a) { var el = Array.prototype.slice.call(document.querySelectorAll('material-checkbox')).find(function (e) { return e.innerText.replace(/\\s+/g, ' ').trim() === a; });
      var i = el && el.querySelector('input'); return !(i && i.checked); }); })()`);
  for (let i = 0; i < 3; i++) {
    const left = await unticked();
    if (!left.length) break;
    for (const a of left) { await pick('checkbox', a, { exact: true }); await sleep(400); }
    await sleep(800);
  }
  const still = await unticked();
  if (still.length && (await capped())) { todo.push('target audience waits for the content rating (no band under 13 until it is below Teen) — rerun --steps=content once it is done'); return; }
  if (still.length) throw new Error(`age bands left unticked: ${still.join(', ')}`);
  await next();
  await sleep(1000);
  await dialog('OK');
  await waitFor(`!!document.querySelector('[debug-id="legal-compliance-accepted-checkbox"]')`, 15000, 'the legal step');
  await pick('checkbox', 'Je certifie que cette application');
  await advance(`/Vous avez déclaré que votre application ne contenait pas/.test(document.body.innerText)`, 'the ads step');
  await advance(`/Approuvé par les enseignants/.test(document.body.innerText)`, 'the Teacher Approved step');
  await pick('radio', 'Ne pas inclure');
  await advance(`/Voici ce que vous nous avez indiqué/.test(document.body.innerText)`, 'the summary');
  const summary = await ev('document.body.innerText');
  if (!summary.includes(bands[0])) throw new Error(`the summary does not list the ${bands[0]} band — not saved`);
  if (bands[0] !== AGES[0]) todo.push(`target audience from ${bands[0]}: the ESRB rating allows nothing younger`);
  await save();
  }

  await goto(`${A}/data-privacy-security`);
  await next('[debug-id="button-next"]');
  await waitFor(`/collecte-t-elle ou partage-t-elle/.test(document.body.innerText)`, 15000, 'the collection question');
  await pick('radio', 'Non', { exact: true, within: 'collecte-t-elle ou partage-t-elle' });
  /* The Families badge is only asked of an app that targets children. */
  if (await ev(`/La mention/.test(document.body.innerText)`)) await pick('radio', 'Oui La mention');
  if (!(await enabled('[debug-id="button-next"]'))) throw new Error('data safety: Suivant stays disabled');
  await next('[debug-id="button-next"]');
  await waitFor(`/Aucune collecte de données déclarée/.test(document.body.innerText)`, 20000, 'the data safety summary');
  /* Data safety cannot be sent before the target audience is: keep it as a
     draft, to be sent once that one is done. */
  if (/vous devez nous indiquer la tranche d.âge cible/.test(await ev('document.body.innerText'))) {
    await press('[debug-id="save-draft-button"]');
    await sleep(2000);
    todo.push('data safety saved as a draft — it is sent once the target audience is declared');
  } else await save();

  await goto(`${A}/ad-id-declaration`);
  await pick('radio', 'Non', { exact: true });
  await save();

  await goto(`${A}/government-apps`);
  await pick('radio', 'Non', { exact: true });
  await save();

  await goto(`${A}/finance`);
  await pick('checkbox', 'Mon appli ne fournit aucune');
  await next();
  await sleep(1500);
  await save();

  await goto(`${A}/health`);
  await pick('checkbox', 'Mon appli ne propose aucune');
  await next();
  await sleep(1500);
  await save();

  await goto(`${A}/overview`);
  const left = await ev(`(function () { var m = /Attention requise \\((\\d+)\\)/.exec(document.body.innerText); return m ? Number(m[1]) : 0; })()`);
  if (left > todo.length) throw new Error(`${left} declaration(s) still need attention`);
  return todo;
}

async function rating(m, A) {
  const yes = RATING[m.slug] || [];
  await goto(`${A}/content-rating-overview`);
  await waitFor(`!!document.querySelector('[debug-id="get-started-start-button"], [debug-id="start-new-questionnaire-button"]')`, 20000, 'the rating page');
  if (await ev(`!!document.querySelector('[debug-id="start-new-questionnaire-button"]')`)) {
    /* A questionnaire started and left is not a rating: the console says so. */
    if (await ev(`/Questionnaire incomplet/.test(document.body.innerText)`)) return 'content rating questionnaire started but not finished — finish it by hand (Modifier)';
    return;   // rated already
  }
  await press('[debug-id="get-started-start-button"]');
  await waitFor(`!!document.querySelector('input[type=email]')`, 20000, 'the rating form');
  await type('input[type=email]', CONTACT);
  await pick('radio', "Jeu L'application");
  await pick('checkbox', "J'accepte les Conditions");
  await next();
  await waitFor(`/Violence, sang/.test(document.body.innerText)`, 20000, 'the questionnaire');
  if (yes.length) return `content rating left for a person: "Oui" to ${yes.join(', ')}, whose follow-up questions are answered by hand`;
  for (let i = 0; i < 40; i++) {
    const r = await ev(`(function () {
      var rs = Array.prototype.slice.call(document.querySelectorAll('material-radio')).filter(function (e) { return e.getBoundingClientRect().width > 0 && (e.innerText || '').trim() === 'Non'; });
      var open = rs.find(function (e) { return !Array.prototype.slice.call(e.parentElement.querySelectorAll('input[type=radio]')).some(function (x) { return x.checked; }); });
      if (!open) return 'done'; open.scrollIntoView({ block: 'center' }); open.querySelector('input').click(); return 'more'; })()`);
    if (r === 'done') break;
    await sleep(1000);
  }
  await press('[debug-id="save-button"]');
  await next();
  await waitFor(`/Vos classifications/.test(document.body.innerText)`, 20000, 'the rating summary');
  await save();
}

async function category(m, app) {
  const cat = CAT_FR[PLAY_CATEGORY[(m.itch || {}).genre]];
  if (!cat) throw new Error(`no category for itch.genre "${(m.itch || {}).genre}"`);
  await goto(`${CONSOLE}/app/${app}/store-settings`);
  await clickText('Modifier');
  await waitFor(`!!document.querySelector('[debug-id="category-dropdown"] dropdown-button')`, 15000, 'the category dialog');
  await tap('[debug-id="category-dropdown"] dropdown-button');
  const n = await ev(`Array.prototype.slice.call(document.querySelectorAll('material-select-dropdown-item, [role=option]')).filter(function (e) { return e.getBoundingClientRect().width > 0; }).map(function (e) { return e.innerText.trim(); }).indexOf(${JSON.stringify(cat)})`);
  if (n < 0) throw new Error(`no category "${cat}" in the console's list`);
  await tap('material-select-dropdown-item, [role=option]', n);
  await ev(`(function () { var b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(function (b) { return b.getBoundingClientRect().width > 0 && b.innerText.trim() === 'Enregistrer'; }); b[b.length - 1].click(); })()`);
  await waitFor(`/Catégorie\\s*\\n\\s*${cat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/.test(document.body.innerText)`, 20000, 'the category to be saved');
  await dialog('Pas maintenant');
  return cat;
}

// ── one game ───────────────────────────────────────────────────────────────

async function setup(slug) {
  const m = JSON.parse(readFileSync(path.join(ROOT, 'games', slug, 'manifest.json'), 'utf8'));
  m.slug = slug;
  const steps = (arg('steps') || STEPS.join(',')).split(',');
  let app = arg('app');
  const log = (s) => console.log(`  ${slug.padEnd(14)} ${s}`);
  try {
    if (steps.includes('create') && !app) { app = await create(m); log(`created — app ${app}`); }
    if (!app) throw new Error('no console app id — pass --app=<id> or include the create step');
    if (steps.includes('bundle')) { await bundle(m, app); log(`bundle ${m.android.versionCode} (${m.android.versionName}) live on internal testing`); }
    if (steps.includes('listing')) log(`listing — ${listing(m)}`);
    if (steps.includes('content')) {
      const todo = await content(m, app);
      log(todo.length ? `app content — done but: ${todo.join('; ')}` : 'app content — all declarations done');
    }
    if (steps.includes('category')) log(`category — Jeu › ${await category(m, app)}`);
    console.log(`OK    ${slug} (app ${app})`);
    return true;
  } catch (e) {
    if (e instanceof WeeklyLimit) { console.log(`STOP  ${slug}: ${e.message}`); return 'limit'; }
    let s = '';
    try { s = ` — screenshot ${await shot(`${slug}-fail`)}`; } catch {}
    console.log(`FAIL  ${slug}${app ? ` (app ${app})` : ''}: ${e.message}${s}`);
    return false;
  }
}

async function main() {
  const games = (arg('games') || arg('game') || '').split(',').filter(Boolean);
  if (!games.length) {
    console.error('usage: play-setup.mjs --game=<slug> | --games=a,b,c  [--app=<id>] [--steps=create,bundle,listing,content,category]');
    process.exit(1);
  }
  let failed = 0;
  for (const [i, g] of games.entries()) {
    const r = await setup(g);
    T && T.close(); T = null;
    if (r === 'limit') {
      const rest = games.slice(i);
      console.log(`      not tried: ${rest.join(', ')} — rerun them with --games=${rest.join(',')}`);
      process.exit(2);
    }
    if (!r) failed++;
  }
  if (failed) process.exit(1);
}

main().catch((e) => { console.error('play-setup:', e.message); process.exit(1); });
