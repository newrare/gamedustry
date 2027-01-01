#!/usr/bin/env node
/*
  store-meta — the page copy for a game, generated from its manifest.

    node tools/publish/store-meta.mjs --game=vipera
    node tools/publish/store-meta.mjs --all
    node tools/publish/store-meta.mjs --game=vipera --out=dist/meta
    node tools/publish/store-meta.mjs --game=vipera --play    # the Play listing
    node tools/publish/store-meta.mjs --all --youtube         # the trailers' descriptions

  butler uploads a build; it cannot touch the page around it. Title, taglines,
  description, tags, the cover image, the screenshots, the embed size and the
  "mobile friendly" checkbox have no public API — they are filled in by hand,
  once per game, in the itch form.

  So this tool does not publish anything: it prints exactly what goes into that
  form, taken from games/<slug>/manifest.json, which is the single source of
  truth for it. Nobody rewrites a tagline in a second place, and two outlets
  cannot drift apart.

  --play prints the OTHER form the same manifest fills: the Google Play store
  listing, which asks for the same copy under different names and different
  hard limits (30 characters of title, 80 of short description, 4000 of full).
  It checks them, because the console refuses the field rather than trimming
  it, and it answers the two questionnaires — content rating and Data safety —
  from what the manifest says the app does: no ads, no account, no network,
  nothing collected. Those answers are a legal declaration, so read them
  against the game before ticking them.
*/

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* The studio's own address, and the only place it is written down. Every
   description ends with a line pointing back at it, so a visitor who lands on
   one itch page can find the other twelve — and so that line is never pasted
   into thirteen forms by hand. Vercel serves the site on the studio's own
   domain, bought at OVH and pointed at the existing project — so this string is
   the one that would change again if the domain ever moved.
   Left empty, the line is simply not printed. */
const SITE = { name: 'Newrare', url: 'https://newrare.app' };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--game=')) || '').split('=')[1] || null;
const outDir = (argv.find((a) => a.startsWith('--out=')) || '').split('=')[1] || null;
const all = argv.includes('--all');
const play = argv.includes('--play');
const html = argv.includes('--html');
const youtube = argv.includes('--youtube');
/* Both stores hold one set of listing images per locale, and
   `tools/lab/shoot-store.mjs` shoots both — so which set this document names
   is a flag, not a guess. The copy itself is printed in both languages either
   way. */
const lang = (argv.find((a) => a.startsWith('--lang=')) || '').split('=')[1] || 'en';


/* The long write-up, plus the one line that is the same on all thirteen pages.
   Markdown, because that is what itch's editor takes: it renders the link and
   keeps "Newrare" as its text. */
function description(m, plain) {
  const body = m.description || '';
  if (!SITE.url) return body;
  /* Play's description field is plain text — a markdown link would be printed
     as its own brackets — where itch's editor renders it. Same sentence, one
     shape each. */
  const line = plain
    ? `A ${SITE.name} game — more at ${SITE.url}`
    : `A ${SITE.name} game — more at [${SITE.name}](${SITE.url}).`;
  return [body, '', line].join('\n');
}

function slugs() {
  if (only) return [only];
  return readdirSync(path.join(ROOT, 'games'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((s) => existsSync(path.join(ROOT, 'games', s, 'manifest.json')))
    .sort();
}

async function manifestOf(slug) {
  const file = path.join(ROOT, 'games', slug, 'manifest.json');
  if (!existsSync(file)) throw new Error(`${slug}: no manifest.json`);
  return JSON.parse(await readFile(file, 'utf8'));
}

/* The tags for the itch form, from `itch.tags` in the manifest.

   NOT `copy.<lang>.tags`, which this used to print: those three phrases per
   language are the site's card copy ("Tap to swerve", "Armour") and there is
   no field on itch that wants them. An itch tag only earns its place if it
   matches one itch already has, because what a tag does is put the page on a
   browse list — so the form's autocomplete is the check: type a tag, and if
   nothing is proposed, drop it.

   Two kinds of tag do not belong here at all: the genre and the platform,
   which the form asks for in their own fields. */
function tagLine(m) {
  const tags = (m.itch && m.itch.tags) || [];
  if (!tags.length) {
    return `No \`itch.tags\` in games/${m.slug}/manifest.json — add them there, once.`;
  }
  return tags.join(', ') + (tags.length > 10 ? '  \n**Over itch\'s limit of 10.**' : '');
}

function section(title, body) {
  return `## ${title}\n\n${body || '—'}\n`;
}

/* The images the itch form asks for, named as files on disk rather than
   described: the cover is required, and a project with no screenshots is a
   page nobody clicks. Both are generated — the copy in this document is
   useless without them, which is why they are part of it.

   itch has no icon field: an HTML project is identified by its cover, and the
   icon is what the cover is built out of. The square icon becomes a listing
   asset again on Play (phase 8). */
/* The dressed listing images: a real frame of play with the game's own
   character, objects and one punchline over it, shot by
   `tools/lab/shoot-store.mjs`. `kind` is which of the four it composes, and
   it is also where the file lives: the phone gallery and the wide `desk`
   pictures are cut to Play's specs and sit in assets/image/google/<lang>/,
   and so is the 1024x500 `feature` graphic; the 630x500 itch cover is in
   assets/image/itch/ (no language folder). itch reuses the phone gallery — Play is what
   dictates its size.

   Everything here falls back: a game whose store images have not been shot
   still gets a document, naming the raw captures and the command that dresses
   them. */
function dressed(slug, kind) {
  const store = kind === 'itch' ? 'itch' : 'google';
  const sub = store === 'itch' ? 'itch' : store + '/' + lang;
  const dir = path.join(ROOT, 'assets', 'image', sub);
  if (!existsSync(dir)) return [];
  const re = kind === 'desk' ? new RegExp('^' + slug + '-desk-\\d+\\.(jpg|png)$')
    : kind === 'itch' || kind === 'feature' ? new RegExp('^' + slug + '-' + kind + '\\.(jpg|png)$')
    : new RegExp('^' + slug + '-\\d+\\.(jpg|png)$');
  return readdirSync(dir).filter((f) => re.test(f)).sort()
    .map((f) => 'assets/image/' + sub + '/' + f);
}

function imageLine(rel, note) {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return `\`${rel}\` — **missing**, ${note}`;
  return `\`${rel}\` — ${Math.round(statSync(abs).size / 1024)} KB`;
}

function images(slug) {
  const cover = dressed(slug, 'itch')[0];
  const dressedShots = dressed(slug, 'phone');
  const shots = dressedShots.length ? dressedShots
    : readdirSync(path.join(ROOT, 'assets', 'image', 'screen'))
        .filter((f) => f.startsWith(slug + '-') && f.endsWith('.jpg'))
        .sort()
        .map((f) => 'assets/image/screen/' + f);

  const out = [
    '**Cover image** (required, 630×500 — itch crops it to 315×250 in a grid)',
    imageLine(cover || `assets/image/itch/${slug}-itch.jpg`,
      `compose it in \`make store\` (format itch) or \`node tools/lab/shoot-store.mjs ${slug} --format itch\``),
    '',
    '**Screenshots**, in this order — itch shows them in a gallery under the',
    'embed. Upload four or five, not ten.'
  ];
  if (!shots.length) {
    out.push(`No \`assets/image/screen/${slug}-NN.jpg\` yet — shoot them with`,
      `\`node tools/lab/shoot-screens.mjs ${slug}\`.`);
  } else {
    out.push('');
    shots.forEach((f) => out.push(`- ${imageLine(f, '')}`));
    if (!dressedShots.length) {
      out.push('', 'These are raw captures. Dress them with the game\'s own character,',
        `objects and punchline — \`node tools/lab/shoot-store.mjs ${slug}\`.`);
    }
  }
  out.push('',
    '**Icon** — itch has no icon field; the cover carries it. The square art is',
    `\`assets/image/icon/${slug}.png\`, and it becomes a listing asset again on Play.`);
  return out.join('  \n');
}

function render(m) {
  const slug = m.slug;
  const itch = m.itch || {};
  const vp = Array.isArray(itch.viewport) ? itch.viewport : [450, 800];
  const en = (m.copy && m.copy.en) || {};
  const fr = (m.copy && m.copy.fr) || {};
  const project = itch.project || m.slug;
  const user = itch.user || 'newrare';
  const channel = itch.channel || 'html5';

  /* The two fields itch itself calls "short description" and "description".
     The long one is the manifest's `description`, written in English, which is
     the same text the site's gallery shows. */
  return [
    `# ${m.title || m.slug} — itch.io page`,
    '',
    `Generated by \`node tools/publish/store-meta.mjs --game=${m.slug}\` from`,
    `games/${m.slug}/manifest.json. Paste it into the itch form; nothing here is`,
    'pushed automatically, because itch has no public API for a page.',
    '',
    section('Title', m.title || m.slug),
    /* itch's "Short description or tagline" is the one line a browse grid
       prints under the cover, and what itch's search reads: `itch.short`,
       which says the KIND of game first ("A one-tap snake game: …"). The
       punchy hook of the itch page (`itch.page.en.hook`) opens the page
       itself, and stands in for a game with no `short`. The itch page is
       written in English, so there is no French one. */
    section('Short description or tagline', (m.itch && m.itch.short)
      || (m.itch && m.itch.page && m.itch.page.en && m.itch.page.en.hook)
      || en.tagline || m.tagline),
    section('Description', description(m)),
    /* The genre is a classification of itch's metadata tab, and a tag that
       repeats it (or the "Mobile friendly" box, or a synonym of another
       tag) is wasted — itch's quality guidelines, #tags. */
    section('Genre', (m.itch && m.itch.genre) || 'No `itch.genre` in the manifest — add it there, once.'),
    section('Tags', tagLine(m)),
    section('Images', images(slug)),
    section('Embed', [
      'Kind of project: **HTML**',
      'Embed in page, with a fullscreen button',
      `Viewport: **${vp[0]} × ${vp[1]}** (portrait, the game is authored at 720×1280)`,
      `Mobile friendly: **${itch.mobileFriendly === false ? 'no' : 'yes'}**`,
      'Automatically start on page load: **no** (the menu is the first screen)',
      'Enable scrollbars: **no**'
    ].join('  \n')),
    section('Colours', [
      `Background: \`${(m.theme && m.theme.bg) || '#0a0a1c'}\``,
      `Accent: \`${(m.theme && m.theme.accent) || '—'}\``
    ].join('  \n')),
    section('Build', [
      '```bash',
      `node tools/build/build.mjs --target=web --dest=itch --game=${m.slug}`,
      `node tools/publish/deploy-itch.mjs --game=${m.slug}     # → ${user}/${project}:${channel}`,
      '```'
    ].join('\n')),
    section('Classification', [
      'Release status: **Released**',
      'Pricing: **free**, no payments',
      'Genre: **Action**',
      'Input: touch, mouse, keyboard',
      /* Not a per-game field, because the answer is per kind of asset and it
         is the same for all thirteen: see the provenance table in
         docs/ASSETS.md, which is the record this line is read off. itch
         enforces the disclosure and can delist a page that omits it. */
      'AI disclosure: **Yes** — the code, the name, the icon, the background art'
        + ' and the music bed; not the sfx (CC0: Kenney, OpenGameArt, VCSL), the pictograms (Lucide)'
        + ' or the type (OFL)'
    ].join('  \n'))
  ].join('\n');
}

/* A field the console will refuse. Play truncates nothing: it rejects the
   form, and the limit is per language, so the FR copy is checked too. */
function fits(label, text, max) {
  const n = (text || '').length;
  if (!text) return `**${label}** — missing`;
  return `${n} / ${max} characters${n > max ? '  \n**Over the limit — the console will refuse it.**' : ''}`;
}

function playImages(slug) {
  /* The dressed gallery if it has been shot — a real frame of play with the
     game's character, its own objects and one punchline over it — and the raw
     captures otherwise. A raw capture is the game's canvas and nothing else,
     which reads as nothing at the size a store card shows it.

     Play holds one graphics set per locale, so which language this document
     names is `--lang=`; the copy below is printed in both either way. */
  const phone = dressed(slug, 'phone');
  const desk = dressed(slug, 'desk');
  const shots = (phone.length
    ? phone
    : readdirSync(path.join(ROOT, 'assets', 'image', 'screen'))
        .filter((f) => f.startsWith(slug + '-') && f.endsWith('.jpg'))
        .sort()
        .map((f) => 'assets/image/screen/' + f)
  ).slice(0, 8);
  const out = [
    '**App icon**, 512×512 PNG — `native/' + slug + '/store/icon-512.png`',
    '(written by `node tools/publish/gen-native.mjs ' + slug + '`)',
    '',
    '**Feature graphic**, 1024×500 — ' + imageLine(dressed(slug, 'feature')[0] || `assets/image/google/${lang}/${slug}-feature.jpg`,
      `compose it in \`make store\` (format feature) or \`node tools/lab/shoot-store.mjs ${slug} --format feature\``),
    '',
    `**Phone screenshots** (${lang}), 2 to 8, portrait 1080×1920 — Play shows them`,
    'in this order and the first two are what a listing card shows:'
  ];
  if (!shots.length) out.push(`No \`assets/image/screen/${slug}-NN.jpg\` — shoot them with \`node tools/lab/shoot-screens.mjs ${slug}\`.`);
  else {
    shots.forEach((f) => out.push(`- ${imageLine(f, '')}`));
    if (!phone.length) {
      out.push('', 'These are raw captures. Dress them with the game\'s own character,',
        `objects and punchline — \`node tools/lab/shoot-store.mjs ${slug}\` →`,
        `\`assets/image/google/${lang}/\`.`);
    }
  }
  /* The tablet slot. Play does not require it, but a listing that fills it is
     the only one that says the game runs on anything but a phone — and it is
     the same picture the web build makes on a wide window. */
  out.push('', '**Tablet screenshots** (7\" and 10\"), landscape 1920×1080 — optional,',
    'and the same two images fill both slots:');
  if (!desk.length) {
    out.push(`None yet — \`node tools/lab/shoot-store.mjs ${slug} --format desk\`.`);
  } else {
    desk.forEach((f) => out.push(`- ${imageLine(f, '')}`));
  }
  return out.join('  \n');
}

/*
  The Play listing, from the same manifest as the itch page.

  Everything here is typed into the console by hand, once per app: `fastlane
  supply` can update a listing but cannot create the app, and neither
  questionnaire has an API at all.
*/
/* Play's full description, plain text. A game with an itch page has already
   written its sales copy there (`itch.page.en`: the hook, the pitch, the
   sections), so Play reads the same words rather than the developer write-up
   of `description` — minus the outro, which invites to press itch's "Run
   game" button. Section titles stand on their own line, list items get a
   bullet, the one tag the copy carries (<b>) is dropped. The French is
   `itch.page.fr`, the same shape adapted rather than translated, and is ''
   until it is written: `description` is English only. A title is shouted
   the house way, its accents taken off as `upper()` takes them off on
   screen. */
const PLAY_SIGN = {
  en: `A ${SITE.name} game — more at ${SITE.url}`,
  fr: `Un jeu ${SITE.name} — d'autres sur ${SITE.url}`
};
export function playFull(m, lang = 'en') {
  const c = m.itch && m.itch.page && m.itch.page[lang];
  if (!c) return lang === 'en' ? description(m, true) : '';
  const strip = (t) => String(t).replace(/<\/?b>/g, '');
  const shout = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const out = [];
  if (c.hook) out.push(strip(c.hook), '');
  for (const p of c.pitch || []) out.push(strip(p), '');
  for (const sec of c.sections || []) {
    out.push(shout(strip(sec.title)));
    for (const p of sec.text || []) out.push(strip(p));
    for (const l of sec.list || []) out.push(`• ${strip(l[0])} — ${strip(l[1])}`);
    out.push('');
  }
  out.push(PLAY_SIGN[lang]);
  return out.join('\n');
}

/* The description of a game's YouTube trailer (--youtube): the Play full
   description above — the same validated itch copy — under the links a viewer
   acts on. YouTube folds a description after its first lines, so the hook and
   the way to play come first. Every link to the site carries `?from=yt-<slug>`,
   which site/script.js reads, so a visit is put down to the video that sent
   it. The hashtags close the text: YouTube shows the first three over the
   title. */
const DISCORD = 'https://discord.gg/Tj5sGAJjza';
const YT = {
  en: {
    play: 'Play it free in your browser:',
    itch: 'Also on itch.io:',
    discord: 'Join the community on Discord:',
    all: 'All the Newrare games:',
    tags: (m) => [m.title, 'IndieGame', String((m.itch && m.itch.genre) || 'Casual').replace(/\s+/g, '').replace(/(Game)?$/, 'Game')]
  },
  fr: {
    play: 'Joue gratuitement dans ton navigateur :',
    itch: 'Aussi sur itch.io :',
    discord: 'Rejoins la communauté sur Discord :',
    all: 'Tous les jeux Newrare :',
    tags: (m) => [m.title, 'JeuIndé', 'JeuGratuit']
  }
};
export function youtubeDesc(m, lang = 'en') {
  const t = YT[lang];
  const slug = m.slug;
  const from = `?from=yt-${slug}`;
  const base = SITE.url + (lang === 'fr' ? '/fr' : '');
  const home = lang === 'fr' ? base : base + '/';
  const c = m.itch && m.itch.page && m.itch.page[lang];
  const strip = (s) => String(s).replace(/<\/?b>/g, '');
  /* the body is playFull without its hook (it opens this text) and without
     its signature (the links below say more) */
  const body = playFull(m, lang).split('\n');
  if (c && c.hook && body[0] === strip(c.hook)) body.splice(0, 2);
  if (body[body.length - 1] === PLAY_SIGN[lang]) body.pop();
  return [
    c && c.hook ? strip(c.hook) : m.title,
    `${t.play} ${base}/guide/${slug}${from}`,
    '',
    ...body,
    `${t.itch} https://newrare.itch.io/${(m.itch && m.itch.project) || slug}`,
    `${t.discord} ${DISCORD}`,
    `${t.all} ${home}${from}`,
    '',
    t.tags(m).map((x) => '#' + x).join(' ')
  ].join('\n');
}

/* The Play category, from the itch genre the manifest already settles
   (`itch.genre`): the two stores name the same shelves differently. */
export const PLAY_CATEGORY = {
  'Action': 'Arcade', 'Puzzle': 'Puzzle', 'Card Game': 'Card', 'Strategy': 'Strategy',
  'Racing': 'Racing', 'Rhythm': 'Music', 'Role Playing': 'Role Playing'
};

function renderPlay(m) {
  const slug = m.slug;
  const a = m.android || {};
  const ads = a.ads || {};
  const monetized = !!(ads.rewarded || ads.interstitial);
  const en = (m.copy && m.copy.en) || {};
  const fr = (m.copy && m.copy.fr) || {};
  const shortEn = (a.copy && a.copy.en && a.copy.en.short) || en.tagline;
  const shortFr = (a.copy && a.copy.fr && a.copy.fr.short) || fr.tagline;
  const full = playFull(m);
  const fullFr = playFull(m, 'fr');
  const genre = m.itch && m.itch.genre;
  const category = PLAY_CATEGORY[genre];

  return [
    `# ${m.title || slug} — Google Play listing`,
    '',
    `Generated by \`node tools/publish/store-meta.mjs --game=${slug} --play\` from`,
    `games/${slug}/manifest.json. The console has no API for any of it.`,
    '',
    section('App', [
      `Application ID: \`${a.appId || '— missing android.appId —'}\``,
      `Version: **${a.versionName || '1.0.0'}** (${a.versionCode || 1})`,
      `Default language: **English (United States)**, second language **French (France)**`,
      `App or game: **Game**  ·  Free or paid: **Free**`,
      `Bundle: \`native/${slug}/android/app/build/outputs/bundle/release/app-release.aab\``,
      '(built by `make android GAME=' + slug + '`)'
    ].join('  \n')),
    section('App name (30 max)', `${m.title || slug}  \n${fits('App name', m.title || slug, 30)}`),
    section('Short description, EN (80 max)', `${shortEn}  \n${fits('Short description', shortEn, 80)}`),
    section('Short description, FR (80 max)', `${shortFr}  \n${fits('Short description FR', shortFr, 80)}`),
    section('Full description, EN (4000 max)', `${full}\n\n${fits('Full description', full, 4000)}`),
    section('Full description, FR (4000 max)', fullFr ? `${fullFr}\n\n${fits('Full description FR', fullFr, 4000)}`
      : 'Not written yet (`itch.page.fr`): write it, or let Play translate the English one.'),
    section('Graphics', playImages(slug)),
    section('Category and contact', [
      category ? `Category: **Games → ${category}** (from the itch genre, ${genre})`
        : 'Category: **Games → ?** — set `itch.genre` in the manifest',
      `Store listing contact e-mail: **contact@${SITE.url.replace('https://', '')}**`,
      `Privacy policy: **${SITE.url}/privacy.html**`,
      `Website: **${SITE.url}**`
    ].join('  \n')),
    section('Content rating questionnaire', [
      'Category: **Game**',
      'Violence, sexuality, language, controlled substances, gambling: **no** to',
      'every question. Nothing is bought with money: the coins, tickets and the',
      'gumball machine of the meta layer are earned by playing and never sold,',
      'so they are not simulated gambling.',
      'User-generated content, user interaction, location sharing: **no**.',
      `Ads: **${monetized ? 'yes' : 'no'}** (from \`android.ads\` in the manifest).`
    ].join('  \n')),
    section('Data safety', [
      '**No data collected, no data shared.** The app is offline: it embeds every',
      'asset, makes no network request, has no account, no analytics and no ad SDK.',
      'The best score is written to the WebView\'s own storage on the device and',
      'never leaves it, which Play does not count as collection.',
      '',
      'Data types: **none**. Data shared: **none**. Data collected: **none**.',
      'Data encrypted in transit: **not applicable** (nothing is transmitted).',
      'Deletion request mechanism: **not applicable**.',
      monetized ? '**This app serves ads — the answers above are wrong, redo the form.**' : ''
    ].filter(Boolean).join('  \n')),
    section('The other declarations', [
      'Target audience: **decide before the Data safety form** — declaring an',
      'under-13 audience puts the app under the Families policy.',
      'Ads: **' + (monetized ? 'contains ads' : 'no ads') + '**.',
      'In-app purchases: **none**.',
      'Government app: **no**  ·  Financial features: **none**.',
      'Content guidelines and US export laws: tick both.',
      'News app: **no**  ·  COVID-19 app: **no**.',
      'AI disclosure: the code, the name, the icon, the background art and the',
      'music bed are AI-generated; the sfx (CC0: Kenney, OpenGameArt, VCSL), the pictograms (Lucide)',
      'and the type (OFL) are not — see docs/ASSETS.md.'
    ].join('  \n')),
    section('Release', [
      'Production access is granted **per app**: the console asks every new game',
      'of this personal account for a closed test with **at least 12 testers',
      'opted in for 14 days in a row** before it may apply for production (seen',
      'on the dashboard of a game created 2026-11-15, although the account',
      'already has an app in production).',
      'Internal testing first: it is one upload and it proves the bundle installs.',
      'The first `.aab` goes up by hand; every later one is',
      '`make play GAME=' + slug + ' BUNDLE=1`.'
    ].join('  \n'))
  ].join('\n');
}

/* ── the Play help page (--play --html) ─────────────────────────────────

   The same answers as the markdown above, laid out in the order the console
   asks for them, every field a box with its own Copy button and its length
   against Play's limit, every picture shown beside the file to upload. One
   page a game in dist/meta/, plus an index. Written for the person filling the
   form, so nothing here is a decision: what is still missing says so in red. */
const H = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function fileInfo(rel) {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return null;
  return { rel, kb: Math.round(statSync(abs).size / 1024) };
}

function playHtml(m) {
  const slug = m.slug;
  const a = m.android || {};
  const en = (m.copy && m.copy.en) || {};
  const fr = (m.copy && m.copy.fr) || {};
  const shortEn = (a.copy && a.copy.en && a.copy.en.short) || en.tagline;
  const shortFr = (a.copy && a.copy.fr && a.copy.fr.short) || fr.tagline;
  const fullEn = playFull(m);
  const fullFr = playFull(m, 'fr');
  const genre = m.itch && m.itch.genre;
  const category = PLAY_CATEGORY[genre] || '?';
  const aab = fileInfo(`native/${slug}/android/app/build/outputs/bundle/release/app-release.aab`);
  const icon = fileInfo(`native/${slug}/store/icon-512.png`);
  const up = (rel) => '../../' + rel;
  const shotsOf = (lang) => {
    const dir = path.join(ROOT, 'assets', 'image', 'google', lang);
    return existsSync(dir) ? readdirSync(dir).filter((f) => new RegExp('^' + slug + '-\\d+\\.jpg$').test(f)).sort()
      .map((f) => `assets/image/google/${lang}/${f}`) : [];
  };
  const deskOf = (lang) => {
    const dir = path.join(ROOT, 'assets', 'image', 'google', lang);
    return existsSync(dir) ? readdirSync(dir).filter((f) => new RegExp('^' + slug + '-desk-\\d+\\.jpg$').test(f)).sort()
      .map((f) => `assets/image/google/${lang}/${f}`) : [];
  };
  const field = (label, text, max, note) => {
    const n = (text || '').length;
    const over = max && n > max;
    const miss = !text;
    return `<div class="f${over || miss ? ' bad' : ''}"><div class="fh"><b>${H(label)}</b>` +
      `<span class="n">${miss ? 'missing' : max ? n + ' / ' + max : n + ' characters'}</span>` +
      (miss ? '' : '<button class="cp">Copy</button>') + `</div>` +
      (miss ? `<p class="miss">${H(note || 'Not written yet.')}</p>`
        : `<textarea readonly rows="${Math.min(18, Math.max(1, Math.ceil(n / 90) + (text.match(/\n/g) || []).length))}">${H(text)}</textarea>`) +
      (note && !miss ? `<p class="note">${H(note)}</p>` : '') + `</div>`;
  };
  const answer = (q, a2, note) => `<tr><td>${H(q)}</td><td><b>${H(a2)}</b>${note ? `<br><small>${H(note)}</small>` : ''}</td></tr>`;
  const pic = (rel, w, label) => {
    const f = fileInfo(rel);
    return f ? `<figure><img src="${up(rel)}"${w ? ` style="max-width:${w}px"` : ''} alt=""><figcaption>${H(label)}` +
      ` <button class="ci" title="Copy the picture to the clipboard, ready to paste into the console">Copy image</button>` +
      `<br><code>${H(rel)}</code> · ${f.kb} KB</figcaption></figure>`
      : `<figure class="bad"><div class="ph">missing</div><figcaption>${H(label)}<br><code>${H(rel)}</code></figcaption></figure>`;
  };
  /* The console is read in French by the person filling it in, so every menu
     path, button, field and answer below is the French console's own label,
     verbatim (Play Console help, hl=fr, checked 2026-11) — the notes around
     them stay English like the rest of the repo. A label Google renames is
     fixed here and nowhere else. */
  const nav = (...p) => `<p class="nav">${p.map(H).join(' <span>›</span> ')}</p>`;
  const CAT_FR = { Arcade: 'Arcade', Puzzle: 'Réflexion', Card: 'Cartes', Strategy: 'Stratégie', Racing: 'Course', Music: 'Musique', 'Role Playing': 'Jeux de rôles' };
  const gallery = (lang) => {
    const shots = shotsOf(lang), desk = deskOf(lang);
    return `<h3>${lang === 'fr' ? 'Français (France) – fr-FR' : 'Anglais (États-Unis) – en-US'}</h3><div class="row">` +
      pic(`assets/image/google/${lang}/${slug}-feature.jpg`, 340, 'Image de présentation 1024×500 (obligatoire)') + `</div>` +
      `<p class="${shots.length >= 2 ? 'ok' : 'warn'}">Captures d'écran pour téléphone : <b>${shots.length}</b> / 8 — 2 minimum (1080×1920).</p>` +
      (shots.length ? `<div class="three">${shots.map((r, i) => pic(r, 0, 'Téléphone ' + (i + 1))).join('')}</div>` : '') +
      `<p class="${desk.length ? 'ok' : 'dim'}">Captures d'écran pour tablette 7 et 10 pouces (facultatif, 1920×1080) : <b>${desk.length}</b></p>` +
      (desk.length ? `<div class="three">${desk.map((r, i) => pic(r, 0, 'Tablette ' + (i + 1))).join('')}</div>` : '');
  };

  const steps = [
    ['1. Créer l\'application', nav('Accueil', 'Créer une application') +
      field('Nom de l\'application', m.title || slug, 30) +
      `<table>${answer('Langue par défaut', 'Anglais (États-Unis) – en-US', 'French is added later as a translation (step 4).')}` +
      `${answer('Application ou jeu', 'Jeu')}${answer('Sans frais ou payante', 'Sans frais')}` +
      `${answer('Déclarations', 'Cocher « Règlement du programme pour les développeurs », « Lois des États-Unis en matière d\'exportation » et les « Conditions d\'utilisation du service Signature d\'application Play »')}</table>` +
      `<p>Then <b>Créer l'application</b>. The <b>Tableau de bord</b> lists the set-up tasks: each one is a step below.</p>`],
    ['2. Importer le bundle (tests internes d\'abord)', nav('Tester et publier', 'Tests', 'Tests internes') +
      `<p><b>Créer une version</b> (top right) → <b>App bundles</b> → <b>Importer</b>. ` +
      `Google keeps the app signing key (<b>Signature d'application Play</b>): the key in <code>~/keys/newrare.keystore</code>, alias <code>${H(slug)}</code>, is only the upload key. ` +
      `<b>Protection automatique</b> needs minSdk 24, which every bundle has.</p>` +
      (aab ? `<p class="ok">Bundle: <code>${H(aab.rel)}</code> · ${(aab.kb / 1024).toFixed(1)} MB</p>` : `<p class="bad">No bundle yet — <code>make android GAME=${H(slug)}</code></p>`) +
      `<table>${answer('Nom du package', a.appId || '—')}` +
      `${answer('Version', `${a.versionName || '—'} (code de version ${a.versionCode || '—'})`, 'Play refuses a code it has seen: every new upload bumps android.versionCode in the manifest, then make android.')}` +
      `${answer('Nom de la version', 'Leave the one Play fills in')}</table>` +
      field('Nouveautés de cette version', `<en-US>\nVersion ${a.versionName || ''}.\n</en-US>\n<fr-FR>\nVersion ${a.versionName || ''}.\n</fr-FR>`, 500) +
      `<p><b>Suivant</b> → <b>Enregistrer et publier</b>. In the <b>Testeurs</b> tab, add an e-mail list and copy the join link to a phone.</p>`],
    ['3. Contenu de l\'application', nav('Surveiller et améliorer', 'Règles et programmes', 'Contenu de l\'application') +
      `<p>Each declaration: <b>Commencer la déclaration</b> (or <b>Gérer</b>), then <b>Enregistrer</b>. The tabs <b>Attention requise</b> / <b>Traitée</b> say what is left.</p><table>` +
      answer('Règles de confidentialité', `${SITE.url}/privacy`) +
      answer('Accès à l\'application', 'Toutes les fonctionnalités sont disponibles sans restriction d\'accès') +
      answer('Annonces', 'Non, mon application ne contient pas d\'annonces', 'Every ad offer is switched off in the build (CONFIG.ads).') +
      answer('Classification du contenu', 'Catégorie : Jeu — « Non » à toutes les questions', 'Violence, sexuality, language, controlled substances, gambling, user interaction, location, purchases: no. Coins, tickets and the gumball machine are earned by playing, never bought: not simulated gambling.') +
      answer('Audience cible et contenu', 'Moins de 13 ans — cocher les tranches d\'âge du jeu (ex. 6-8 ans, 9-12 ans, 13-15 ans)', 'This puts the app under the Families policy. Answer it BEFORE Sécurité des données.') +
      answer('Sécurité des données', 'Aucune donnée collectée, aucune donnée partagée', 'Offline app: no network request, no account, no analytics, no ad SDK. Saves stay in the WebView storage on the device. Chiffrement en transit and demande de suppression: not applicable.') +
      answer('Applications gouvernementales', 'Non') + answer('Fonctionnalités financières', 'Aucune') + answer('Santé', 'Aucune') +
      answer('Applications d\'actualités', 'Non') + `</table>`],
    ['4. Fiche Play Store', nav('Accroître le nombre d\'utilisateurs', 'Présence sur le Play Store', 'Fiche Play Store principale') +
      `<p>Section <b>Informations sur l'application</b>, in the default language:</p>` +
      field('Description courte — anglais (80)', shortEn, 80) +
      field('Description complète — anglais (4000)', fullEn, 4000) +
      `<p>Then <b>Gérer les traductions</b> → <b>Ajouter vos propres traductions</b> → <b>Français (France) – fr-FR</b>:</p>` +
      field('Description courte — français (80)', shortFr, 80) +
      field('Description complète — français (4000)', fullFr, 4000, fullFr ? '' : 'Not written yet: the French sales copy (itch.page.fr) does not exist. Write it, or let Play translate the English one.')],
    ['5. Éléments graphiques', `<p>Same page, section <b>Éléments graphiques</b> — once in English, once more in the French translation, each with its own pictures.</p><div class="row">` +
      (icon ? pic(icon.rel, 128, 'Icône de l\'application 512×512 (obligatoire)') : pic(`native/${slug}/store/icon-512.png`, 128, 'Icône de l\'application 512×512 (obligatoire)')) + `</div>` +
      gallery('en') + gallery('fr')],
    ['6. Paramètres de la fiche', nav('Accroître le nombre d\'utilisateurs', 'Présence sur le Play Store', 'Paramètres de la fiche Play Store') +
      `<table>${answer('Catégorie de votre application', `Jeux › ${CAT_FR[category] || category}`, genre ? 'From the itch genre: ' + genre : 'Set itch.genre in the manifest')}` +
      `${answer('Gérer les tags', 'Jusqu\'à 5, parmi les « Suggestions de tags » de la catégorie')}` +
      `${answer('Coordonnées — e-mail', 'contact@' + SITE.url.replace('https://', ''))}${answer('Coordonnées — site Web', SITE.url)}</table>`],
    ['7. Publier', `<p>Internal testing first: install from the join link and play a round on a real phone — the release build is shrunk by R8, which only a device can prove harmless.</p>` +
      nav('Vue d\'ensemble de la publication') +
      `<p>Send the changes for review (<b>Envoyer les modifications pour examen</b>). Then ` +
      `<b>Tester et publier</b> › <b>Production</b> → <b>Créer une version</b> → <b>Ajouter à partir de la bibliothèque</b> (the tested bundle) → <b>Lancer le déploiement en production</b>. ` +
      `Before production, every new game needs a <b>closed test</b> with at least <b>12 testers opted in for 14 days in a row</b> (<b>Tester et publier</b> › <b>Tests</b> › <b>Tests fermés</b>) — production access is granted per app, whatever the account already has live.</p>` +
      `<p>Every later update: bump <code>android.versionName</code> / <code>versionCode</code> in the manifest, <code>make android GAME=${H(slug)}</code>, then <code>make play GAME=${H(slug)} BUNDLE=1</code> sends the bundle to internal testing.</p>`]
  ];

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${H(m.title || slug)} — Google Play</title><style>
:root { color-scheme: light dark; --bg:#f6f6f8; --fg:#1d1d22; --card:#fff; --line:#ddd; --dim:#777; --ok:#1a7f37; --bad:#c62828; --warn:#b26a00; --acc:#3b5bdb; }
@media (prefers-color-scheme: dark) { :root { --bg:#141418; --fg:#e8e8ee; --card:#1e1e24; --line:#33333b; --dim:#9a9aa5; --ok:#4cc26a; --bad:#ff6b6b; --warn:#f0a330; --acc:#7f9cff; } }
body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
main { max-width:960px; margin:0 auto; padding:24px 16px 80px; }
header { display:flex; gap:16px; align-items:center; } header img { width:72px; height:72px; border-radius:16px; }
h1 { margin:0; } h2 { margin:32px 0 10px; font-size:19px; } h3 { margin:16px 0 6px; font-size:15px; color:var(--dim); }
section { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:4px 18px 16px; margin-top:16px; }
a { color:var(--acc); } code { font-size:13px; }
.f { margin:12px 0; } .fh { display:flex; align-items:center; gap:10px; } .fh .n { color:var(--dim); font-size:13px; margin-left:auto; }
.f.bad .fh .n, .bad, .miss { color:var(--bad); }
textarea { width:100%; box-sizing:border-box; margin-top:4px; font:14px/1.45 ui-monospace,Menlo,monospace; background:var(--bg); color:var(--fg); border:1px solid var(--line); border-radius:8px; padding:8px; resize:vertical; }
button.cp { border:1px solid var(--line); background:var(--bg); color:var(--fg); border-radius:6px; padding:2px 10px; cursor:pointer; }
button.cp.done { color:var(--ok); border-color:var(--ok); }
table { width:100%; border-collapse:collapse; margin:8px 0; } td { border-top:1px solid var(--line); padding:7px 6px; vertical-align:top; } td:first-child { width:34%; color:var(--dim); }
small { color:var(--dim); } .note { color:var(--dim); font-size:13px; margin:2px 0 0; }
.row { display:flex; flex-wrap:wrap; gap:12px; } figure { margin:0; font-size:12px; color:var(--dim); } figure img { display:block; border-radius:6px; border:1px solid var(--line); }
.three { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:16px; margin:8px 0; } .three img { width:100%; height:auto; }
button.ci { border:1px solid var(--line); background:var(--bg); color:var(--fg); border-radius:6px; padding:1px 8px; font-size:12px; cursor:pointer; margin:4px 0 2px; }
button.ci.done { color:var(--ok); border-color:var(--ok); } button.ci.fail { color:var(--bad); border-color:var(--bad); }
.ph { width:120px; height:80px; display:grid; place-items:center; border:1px dashed var(--bad); border-radius:6px; }
.ok { color:var(--ok); } .warn { color:var(--warn); } .dim { color:var(--dim); }
.nav { display:inline-block; margin:10px 0 4px; padding:4px 10px; border-radius:6px; background:var(--bg); border:1px solid var(--line); font-weight:600; } .nav span { color:var(--dim); font-weight:400; }
</style></head><body><main>
<p><a href="index.html">← All games</a></p>
<header>${icon ? `<img src="${up(icon.rel)}" alt="">` : ''}<div><h1>${H(m.title || slug)}</h1><div class="dim">${H(a.appId || '')} · v${H(a.versionName || '')} (${H(a.versionCode || '')})</div></div></header>
${steps.map(([t, b]) => `<section><h2>${H(t)}</h2>${b}</section>`).join('\n')}
<p class="dim">Generated by <code>node tools/publish/store-meta.mjs --game=${H(slug)} --play --html</code> from games/${H(slug)}/manifest.json — edit the manifest, not this page.</p>
</main><script>
document.querySelectorAll('button.cp').forEach(function (b) {
  b.addEventListener('click', function () {
    var t = b.closest('.f').querySelector('textarea');
    var done = function () { b.textContent = 'Copied'; b.classList.add('done'); setTimeout(function () { b.textContent = 'Copy'; b.classList.remove('done'); }, 1400); };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () { t.select(); document.execCommand('copy'); done(); });
    else { t.select(); document.execCommand('copy'); done(); }
  });
});
/* A picture goes to the clipboard as PNG, the one image type every browser's
   clipboard takes: redrawn on a canvas at its natural size. The blob is
   handed over as a promise so the click's user activation still holds when
   it resolves (Safari). Needs the page served over http (make listings or
   the lab's /play/): over file:// the canvas is tainted and the copy fails. */
document.querySelectorAll('button.ci').forEach(function (b) {
  b.addEventListener('click', function () {
    var img = b.closest('figure').querySelector('img');
    var mark = function (cls, word) { b.textContent = word; b.classList.add(cls); setTimeout(function () { b.textContent = 'Copy image'; b.classList.remove(cls); }, 1600); };
    var png = new Promise(function (res, rej) {
      try {
        var c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        c.toBlob(function (bl) { bl ? res(bl) : rej(new Error('no blob')); }, 'image/png');
      } catch (e) { rej(e); }
    });
    if (!navigator.clipboard || !window.ClipboardItem) { mark('fail', 'Not supported'); return; }
    navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      .then(function () { mark('done', 'Copied'); }, function (e) { b.title = String(e && e.message || e); mark('fail', 'Failed'); });
  });
});
</script></body></html>
`;
}

function playIndex(games) {
  const rows = games.map((m) => {
    const slug = m.slug;
    const aab = existsSync(path.join(ROOT, `native/${slug}/android/app/build/outputs/bundle/release/app-release.aab`));
    const shots = ['en', 'fr'].map((l) => {
      const d = path.join(ROOT, 'assets', 'image', 'google', l);
      return existsSync(d) ? readdirSync(d).filter((f) => new RegExp('^' + slug + '-\\d+\\.jpg$').test(f)).length : 0;
    });
    const feat = ['en', 'fr'].every((l) => existsSync(path.join(ROOT, 'assets', 'image', 'google', l, slug + '-feature.jpg')));
    const frFull = !!(m.itch && m.itch.page && m.itch.page.fr);
    const c = (ok, t) => `<td class="${ok ? 'ok' : 'bad'}">${t}</td>`;
    return `<tr><td><a href="${slug}-play.html">${H(m.title || slug)}</a></td>${c(aab, aab ? 'signed' : 'missing')}` +
      `${c(feat, feat ? 'yes' : 'missing')}${c(shots[0] >= 2 && shots[1] >= 2, shots.join(' / '))}${c(frFull, frFull ? 'yes' : 'missing')}</tr>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Google Play listings</title><style>
:root { color-scheme: light dark; --bg:#f6f6f8; --fg:#1d1d22; --line:#ddd; --ok:#1a7f37; --bad:#c62828; --acc:#3b5bdb; }
@media (prefers-color-scheme: dark) { :root { --bg:#141418; --fg:#e8e8ee; --line:#33333b; --ok:#4cc26a; --bad:#ff6b6b; --acc:#7f9cff; } }
body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
main { max-width:860px; margin:0 auto; padding:24px 16px; } table { width:100%; border-collapse:collapse; } td, th { text-align:left; padding:7px 8px; border-top:1px solid var(--line); }
a { color:var(--acc); } .ok { color:var(--ok); } .bad { color:var(--bad); }
</style></head><body><main><h1>Google Play listings</h1>
<table><tr><th>Game</th><th>Bundle</th><th>Feature graphic</th><th>Phone shots EN / FR (≥ 2)</th><th>FR full description</th></tr>
${rows}</table></main></body></html>
`;
}

async function main() {
  if (!only && !all) {
    console.error('usage: store-meta.mjs --game=<slug> | --all   [--out=<dir>] [--lang=en|fr] [--play]');
    process.exit(1);
  }
  if (youtube) {
    /* one text file a trailer, named like the video it goes under, plus all
       of them in one page to read through */
    const dir = path.join(ROOT, outDir || 'dist/meta/youtube');
    await mkdir(dir, { recursive: true });
    const book = [];
    for (const slug of slugs()) {
      const m = await manifestOf(slug);
      m.slug = m.slug || slug;
      for (const l of ['en', 'fr']) {
        const text = youtubeDesc(m, l);
        if (text.length > 5000) console.error(`${slug} ${l}: ${text.length} characters, over YouTube's 5000`);
        await writeFile(path.join(dir, `${slug}-trailer-landscape-${l}.txt`), text + '\n');
        book.push(`## ${slug}-trailer-landscape-${l}.mp4\n\n\`\`\`text\n${text}\n\`\`\`\n`);
      }
    }
    await writeFile(path.join(dir, 'youtube.md'), `# YouTube descriptions\n\nGenerated by \`node tools/publish/store-meta.mjs --all --youtube\` from each games/<slug>/manifest.json (\`itch.page\`) — edit the manifest, not this page.\n\n` + book.join('\n'));
    console.log(`wrote ${book.length} descriptions in ${path.relative(ROOT, dir)}/ + youtube.md`);
    return;
  }
  if (play && html) {
    const dir = path.join(ROOT, outDir || 'dist/meta');
    await mkdir(dir, { recursive: true });
    const games = [];
    for (const slug of slugs()) {
      const m = await manifestOf(slug);
      m.slug = m.slug || slug;
      games.push(m);
      await writeFile(path.join(dir, `${slug}-play.html`), playHtml(m));
    }
    if (!only) await writeFile(path.join(dir, 'index.html'), playIndex(games));
    console.log(`wrote ${games.length} page${games.length === 1 ? '' : 's'} in ${path.relative(ROOT, dir)}/${only ? '' : ' + index.html'}`);
    return;
  }
  for (const slug of slugs()) {
    const m = await manifestOf(slug);
    const text = play ? renderPlay(m) : render(m);
    if (outDir) {
      const dir = path.join(ROOT, outDir);
      await mkdir(dir, { recursive: true });
      const file = path.join(dir, `${slug}${play ? '-play' : ''}.md`);
      await writeFile(file, text);
      console.log(`wrote ${path.relative(ROOT, file)}`);
    } else {
      process.stdout.write(text + '\n');
    }
  }
}

/* Imported by tools/publish/play-push.mjs for playFull — the Play listing
   is pushed with the very text this page shows — so it only runs as a
   command. */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error('store-meta failed:', err.message); process.exit(1); });
}
