# Industrialization — the game factory

This repo started as a template for playable ads. It is becoming a **factory**:
one source per game, three build targets, and the tooling to author, build and
publish them.

```
idea ──▶ prototype ──▶ game on the motor ──▶ web (site + itch) ──▶ measure ──┬─▶ portals
         (raw page)                                                          ├─▶ playable
                                                                             └─▶ android
```

The first arrow is deliberately outside the factory: a **prototype** is one raw
HTML page in `prototype/`, written from scratch, with no motor, no manifest and
no build step. It answers "is this fun?" and nothing else. Only a validated idea
is converted into a game on the motor, and from there every target below is a
build of that one source. See CLAUDE.md, *Three kinds of request*.

A game is written **once**. `games/<slug>/game.js` is the only game-owned code;
what changes between targets is the shell the builder wraps around it. The
playable is no longer the reason the repo exists — it is one of four outlets.

This is the plan of record; the phasing at the end is the order to build it in,
and the prerequisite decisions are settled — see [Decisions](#decisions).

Four pieces exist already:

- **The extraction.** The motor lives once in `packages/`; every game owns only
  `page.html`, `skin.css`, `game.js` and `manifest.json`. `node tools/build/build.mjs`
  assembles them and `--check` proves all 13 units (12 games + the template)
  rebuild **byte-identically**.
- **The `playable` target**, which is what that build produces.
- **The public site**, in `site/`, assembled by `node tools/build/build-site.mjs`.
- **The `android` target** — the web build inside Capacitor, `make android GAME=<slug>`. See [android](#android).

Everything else below is still to build.

## The three targets

|              | web (site + itch)  | playable        | android        |
| ------------ | ------------------ | --------------- | -------------- |
| output       | `dist/web/`        | 1 inlined HTML  | `.aab`         |
| adapter      | web / portal SDK   | MRAID           | Capacitor      |
| build adds   | meta layer, frame  | MRAID, CTA      | AdMob, consent |
| build drops  | 5 MB cap, base64   | meta, backend   | store CTA      |
| size cap     | free, shared cache | < 5 MB          | free           |
| meta layer   | yes, + backend     | no              | yes            |
| storage      | first-party, safe  | localStorage    | native         |
| deploy       | Vercel + `butler`  | manual delivery | fastlane       |
| review delay | none               | none            | days to weeks  |
| audience     | players            | ad networks     | Play           |

`web` covers three destinations — the newrare site, itch, and later the portals —
because they are one adapter with different configuration. The code cost is paid
once.

**Why the web comes before native.** It is the cheapest end-to-end deployment
loop that exists — no review, no signing, no store account, updates live in
seconds — and it carries the full **meta layer** (start screen, options,
progression, leaderboard). It is a dress rehearsal for the native app, on the web.

**The division of labour between the two web destinations:**

|         | newrare site                         | itch                       |
| ------- | ------------------------------------ | -------------------------- |
| traffic | none, you bring it                   | modest, but free discovery |
| control | total (SEO, backend, analytics, ads) | a page and an iframe       |
| storage | first-party, reliable                | sandboxed, may be blocked  |
| revenue | 100% yours                           | donations only             |
| cost    | hosting + the work                   | zero                       |

The site is the **home** — canonical URL, real progression, real leaderboard.
itch and the portals are **acquisition**. Ship both from day one; they are one
build.

## Target repo layout

```
newrare-arcade/
├── site/                  ← the newrare website (static), deployed on push
│                            the builder drops the games under dist/site/games/
├── packages/
│   ├── engine/            ← sections 3 + 7, extracted (frame, input, loop, audio, Fx)
│   ├── shell/             ← section 5 (HUD, Pop, Overlay, intro, end screen)
│   ├── platform/          ← the adapter interface + one impl per target
│   │   ├── mraid.js
│   │   ├── web.js         ← itch, and the base for portals
│   │   ├── poki.js
│   │   ├── crazygames.js
│   │   └── capacitor.js
│   ├── frame-web/         ← desktop letterbox dressing (see Delta 1)
│   └── meta/              ← start screen, options, i18n, progression, leaderboard
├── games/<slug>/
│   ├── game.js            ← sections 1, 2, 6 — the only game-owned code
│   ├── skin.css           ← the SKIN block
│   ├── manifest.json      ← per-game target config
│   └── assets/            ← sounds and images in source form, not base64
├── targets/               ← one builder per target: web, playable, android
├── tools/
│   ├── lab/               ← author and inspect
│   ├── build/             ← build.mjs and the checks, now build assertions
│   └── publish/           ← deploy-itch, store-meta, gen-native (phase 8)
├── prototype/             ← one raw HTML page per idea: no motor, no build
├── lab/                   ← the HTML workbenches (overlay-pop, bubble…)
└── dist/                  ← gitignored build output
```

**Still no bundler for the games.** `tools/build/build.mjs` is a plain Node script
concatenating text files, the way `tools/build/build.mjs` already does. The `no build step` rule in [CLAUDE.md](../CLAUDE.md) now means: *the
games* have no build step — the factory around them may. Real dependencies appear
only at the `android` target, where Capacitor and fastlane are unavoidable.

**The playable's invariant holds.** `--target=playable` regenerates every
`games/<slug>/index.html` with a **null diff**, verified by
`node tools/build/build.mjs --check`. That is the
acceptance test for the whole extraction: if the diff is not empty, the
extraction is wrong. The old `check-motor.mjs` drift checker is gone: it has been
replaced by that assertion.

## Per-game manifest

```json
{
  "slug": "vipera",
  "title": "Vipera",
  "tagline": "Tap to swerve, grow, dodge.",
  "targets": ["web", "playable", "android"],
  "theme": { "bg": "#0a0a1c", "accent": "#5ef2a0" },
  "itch": {
    "user": "newrare",
    "project": "vipera",
    "channel": "html5",
    "viewport": [450, 800],
    "mobileFriendly": true,
    "frame": "device",
    "cta": false
  },
  "android": {
    "appId": "com.newrare.vipera",
    "ads": { "rewarded": true, "interstitial": true }
  }
}
```

The manifest is the single source of truth. `CONFIG` in the built file, the hub
card, the Capacitor config, the itch push arguments and the store copy are all
derived from it — never edited in two places. `targets` is also how a game in
construction holds itself back: an empty list ships nowhere, and the outlets are
added one at a time as the game earns them.

## The platform adapter

Section 4 (`AD GLUE`) generalizes into one interface. Every target implements it;
the engine and the games only ever call it.

```js
Platform = {
  whenReady(cb),        // MRAID ready | portal SDK init | immediate
  watchVisibility(),    // pause the loop off-screen
  openStore(),          // store URL | itch page | no-op
  track(event, data),
  ads: {                // NEW — the playable target has no equivalent
    interstitial(done),
    rewarded(done),     // done(granted)
    gameplayStart(),    // portals require this pair
    gameplayStop()
  },
  storage: { get, set } // Store, with the memory fallback of Delta 2
}
```

`ads` is the one genuinely new abstraction. On `playable` and `itch`
every method is a no-op that calls back immediately; on portals it maps to their
SDK; on `android` it maps to AdMob.

## prototype — the validation loop, outside the motor

The point of the factory is to try a concept in an evening and throw it away
without guilt. That step used to be a build target (`--target=proto`, a devtools
panel, `tools/lab/serve.mjs`): a prototype was a real `Game` module running in a
stripped shell, so promotion was additive and no gameplay code moved.

**It was removed.** The capability was real — a slider on every `CONFIG` number,
`?seed=` for a reproducible run, pause and frame-step — but nobody used it: no
game ever implemented the `debugShapes` / `debugCounts` hooks the panel read, and
iteration happens on the web build (`node tools/lab/serve-site.mjs`, a full
rebuild in ~0.3 s with reload on save). What it cost was worse than the dead
weight: calling that build a "proto" made *prototype* mean "a game on the motor",
so a request to test an idea quickly produced a full game — four sources, an
intro, a manifest and a catalogue entry — instead of a page.

So a prototype is now a **raw HTML page** in `prototype/`, and it owes the motor
nothing:

- **one file, no build, no server** — opening it over `file://` is the loop;
- **no motor, no template, no manifest, nothing under `games/`** — a canvas, a
  rAF loop and a pointer handler;
- **no ceremony** — no intro, no CTA, no end screen, no sfx, no icon, no FR/EN
  copy, no catalogue entry;
- **it may be ugly** — what has to be right is the mechanic under a finger.

Converting a validated prototype into a game is a separate step and it follows
the full recipe: the four sources, the SKIN, the one-sentence intro with its
animated demo, the sfx, the manifest, the catalogues. Only the gameplay
functions travel; the prototype's own loop and canvas plumbing are what the
motor already owns. The page stays in `prototype/` as the record of the idea.

If the live tunables are ever missed, the cheap way back is a `?dev=1` layer on
the web build — not a fourth target.

## web — the newrare site and itch

The newrare site is **static HTML/CSS** and lives in this repo under `site/`. It
exists: a studio page carrying the playables, the two store apps, the studio copy
and the legal terms, bilingual FR/EN, with the games played in a 9:16 modal and
their screenshots in a lightbox.

`node tools/build/build-site.mjs` already assembles it into `dist/site/` — it runs
`build.mjs --target=web`, copies `site/`, then each game's self-contained web
`index.html`, then each game's icon and screenshots out of `assets/`, and
rewrites the catalogue with what it found on disk. **This is the deployable site
today**: a web build is a single self-contained file, so shipping it is a copy.
`node tools/lab/serve-site.mjs` runs that same build and serves it with reload on
save — there is deliberately no second way to assemble the site.

The `web` target exists and delivers Delta 3 (see below): section 4 becomes
`packages/platform/web.js` — no MRAID, no store link, no CTA band — and
`packages/webshell/` replaces the intro with the menu of a finished game: the
game's own painted backdrop behind it (`assets/image/master/`, or its SKIN's gradient
when it has no art), its own typeface out of the OFL pack in `assets/motor/font/`, the
SKIN's title breathing above it, PLAY / LEADERBOARD / OPTIONS / HELP stacked
against the right edge, and three panels that open in that same band without
leaving the screen — the how-to-play demo among them. A game with more than one
mode lists them in `web.modes` and gets one entry per extra mode under PLAY;
the shell writes the chosen key to `CONFIG.mode` and the game reads it when it
resets (`radiam` declares one, its endless eclipse). OPTIONS is the local-only
first slice of the meta layer: music, sfx and callout switches
(`Sound.setMuted`, `Music.setMuted`, `Pop.setEnabled`), FR/EN live, and a
best-score reset, all persisted through `Store`. The round itself gets the two
controls a playable has no use for — MENU and OPTIONS, in the bottom-right
corner of the round (Delta 4). Either one pauses the loop,
which freezes the world and the clock together, and opens one card over it;
leaving does not call `endRound`, so an abandoned round writes no score. It reads a
`window.__WEB__` handle injected into the bootstrap, so the motor stays unaware
of it and the playable artifacts rebuild byte-identically.

The builder now ships that in two shapes, chosen with `--dest`. `--dest=site`
(the default) writes the split build below; `--dest=itch` writes one
self-contained `dist/itch/<slug>/index.html`, because an itch project is
uploaded alone and has nobody to share a cache with. What is left for this
target is the meta layer (phase 5). The page itself does not change shape.

```
dist/web/
├── engine.<hash>.js        ← sections 3+4+5, shared by every game, cached once
├── boot.<hash>.js          ← section 7 + the web handle + the menu, shared
├── engine.<hash>.css       ← the motor stylesheet + the desktop dressing
├── menu.<hash>.css
└── <slug>/
    ├── index.html          ← thin page: the shared files, then its own two
    ├── config.<hash>.js    ← sections 1+2 — CONFIG and ASSETS as file paths
    ├── game.<hash>.js      ← section 6
    └── assets/…            ← sounds and images as files, no longer base64
```

There is no hub: the site is the hub. The four scripts are the same sections in
the same order the single file concatenates — they run at global scope instead
of inside one IIFE, which is the whole difference and the reason a game needs
no change to be split. Every name is content-hashed, so `vercel.json` serves
them `immutable`.

Three things this target gets that no other web destination does:

1. **Shared cache.** The engine is one file across nine games, so the second game
   a visitor opens starts instantly. This is the reward for dropping the
   single-file constraint — and the reason assets stop being base64 (a data URI
   is ~33% larger than the file it encodes and is re-downloaded per game).
1. **First-party storage.** No sandboxed iframe, no third-party cookie policy:
   `localStorage` is reliable, so progression, best scores and settings actually
   persist. itch is the degraded case, not the reference.
1. **A backend is possible.** A real leaderboard, accounts, cloud saves — the
   parts of `packages/meta` that itch can never host. Start with the local-only
   version, add the server later behind the same interface.

The CTA fallback baked into every game points at `https://newrare.app/#playables`,
written once per game in `CONFIG.storeUrl` and rewritten across the template and
the thirteen games when the domain landed.

**A custom domain was a store prerequisite, not a site prerequisite** — and it is
now in place. `newrare.app` is registered at OVH, whose DNS zone holds the apex
`A` record and the `www` `CNAME` that Vercel asked for; the Vercel project is
unchanged, it simply answers on that name and issues its own certificate. The
`www` host redirects to the apex in 308.

Two consequences worth writing down. `https://newrare.app/app-ads.txt` is served
from the root of a domain the studio owns, which is what AdMob requires of the
developer domain of a Play listing and what a `*.vercel.app` host could never
provide. And the support address is `contact@newrare.app`, an OVH redirection to
the personal Gmail rather than a mailbox — enough to receive, which is all Play
and AdMob need; sending *as* that address would need a real mailbox and Gmail's
"send mail as" wired to OVH's SMTP, because the SPF record is a strict
`-all`.

**The site is where the store paperwork lives**: `app-ads.txt`, the privacy policy
URL (mandatory as soon as an ad SDK ships) and a public support address.

**Ads on the site are yours.** Unlike a portal, nobody takes a share — but nobody
brings traffic either. Do not wire ads into the site before the measurement phase
says which games hold an audience; an empty site with ads on it earns nothing and
looks worse.

## The three real deltas for the web adapter

Everything else already works: the keyboard is wired (`SPACE`, arrows through
`Input.swipe`), `Sound.unlock()` already handles the required user gesture, and
there are zero external requests — so the itch sandbox needs no adaptation.

### Delta 1 — portrait on desktop — **done**

The motor letterboxes 720×1280. On a 16:9 desktop screen that means two huge
black bands. `packages/frame-web/frame.css` dresses them: a background and a
halo built from the theme tokens the SKIN already defines — so it reskins itself
with the game and reads no manifest — plus a device bezel on `#frame`, which
rides the frame's own transform and therefore keeps its proportions at every
window size.

It is one media query wide (`min-aspect-ratio: 62/100`, `min-height: 480px`) and
inert everywhere else, so the site's 9:16 modal and every phone are exactly as
they were. The one thing CSS could not do is leave room for the bezel — the
motor scales the frame to the full window — so the engine grew
`CONFIG.layout.framePad`, screen pixels reserved before the scale is computed:
0 for a playable, and an accessor on the web target (`packages/platform/web.js`)
because the answer changes with the window.

On the itch page side, set the embed window to portrait (~450×800), enable the
fullscreen button, and tick **mobile friendly** — on a phone the game fills the
screen and the dressing disappears.

### Delta 2 — `Store` has no memory fallback — **done**

This one only bites on itch and the portals — on your own origin `localStorage`
works normally. itch serves the game from a sandboxed iframe on
`html-classic.itch.zone`, so a browser blocking third-party storage makes
`localStorage` **throw**.

The current implementation already catches, so nothing crashes:

```js
// template/game-template.html:1464
var Store = {
  get: function (k, d) { try { … } catch (e) { return d; } },
  set: function (k, v) { try { … } catch (e) {} }
};
```

But `set` swallowing the error means the value is lost immediately — not even
within the session, because the next `get` also throws and returns the default.
Best score and progression vanish silently for those players.

Fixed: both accessors are backed by an in-memory map. `set` always writes to it
and then tries `localStorage`; `get` reads `localStorage` first and falls back
to the map. On our own origin the map is only a mirror; in a sandboxed iframe it
is session-scoped persistence instead of none. It had to land before any
retention measurement, otherwise the numbers would be false.

### Delta 3 — `openStore()` has no store — **done**

Per destination: on the site it points back at the hub or at the game's page (and
later at the real store listing once the app exists); on itch, at the itch page;
on a portal, nowhere — outbound links are usually forbidden.

Settled the simplest way: the CTA has no destination on the web, so it does not
ship. `packages/platform/web.js` zeroes `CONFIG.layout.ctaHeight` before the
first layout, so the band goes back to `Layout`; the webshell hides the bar and
rewires the end screen's install button to PLAY AGAIN and its replay link to
MENU — the map and the level again, drawn as two icons, on a game that declares
`web.levels` (see [LEVELS.md](LEVELS.md)). Nothing in the motor branches on a
target.

### Delta 4 — a round with no way out — **done**

A playable never needs one: the round *is* the ad, it lasts forty seconds, and
the only button that matters is the install CTA. A game the player owns needs
both a way back to the menu and a way to turn the music off without finishing
first — and it needs them where a player looks, at the top of the screen.

Neither shape of "in the HUD" worked. A row of their own had to come out of
`CONFIG.layout.hudHeight`, which moves every game's play area for two buttons;
splitting the band 80/20 left the game's HUD squeezed and the score off-centre.
The HUD is the game's, all of it — a level pill, a timer, a lives count, a big
score — and the thirteen fill it differently.

So they sit in the **bottom-right corner** instead (`#web-ctls`, in
`packages/webshell/menu.css`): the corner the web menu's own entries come out
of, so leaving a round and coming back stay on the same side of the screen, and
the corner a thumb is already on. `--hud-h`, `--cta-h` and `Layout` are all
untouched. They do sit over the play area, which is why they stay small and
dark rather than becoming a bar: a 58 design px circle with an 82 px
transparent hit area — a real thumb target on a phone without a 44 pt disc over
the game.

MENU and OPTIONS both pause first, and the pause is one call: the clock is
`Loop`'s (`Round.tick` runs inside `frameUpdate`), so freezing the loop freezes
the world, the timer and the game's update together, and the music is ducked
rather than stopped. The webshell re-pauses after a tab comes back, because the
motor's own visibility handler would otherwise resume a round the player left
frozen behind a card. Leaving does not call `endRound`: an abandoned round
writes no best score. ESCAPE is that pause on a keyboard.

## Tooling

Three families, by what they are for.

| family           | tools                                                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools/lab/`     | `serve-site.mjs` (the site + live reload), `embed-asset`, `embed-icon`, `shoot-screens`, `shoot-store`, `bench-pop` (what a callout costs on an emulated phone) |
| `tools/build/`   | `build.mjs`, `extract.mjs`, `build-site.mjs`, `check-size`                                                                                                      |
| `tools/publish/` | `deploy-itch.mjs` (butler push, target read from the manifest), `store-meta.mjs` (the itch page copy, generated from the manifest), `gen-native` (phase 8)      |

The HTML workbenches in [lab/](../lab/) — `overlay-pop`, `bubble`, `brick` —
stay where they are: they are visual ateliers, not scripts.

Everything in `tools/` is flat today. Moving the scripts into these
subdirectories breaks the paths quoted in [CLAUDE.md](../CLAUDE.md),
[README.md](../README.md) and [docs/CREATING_A_GAME.md](CREATING_A_GAME.md), so it
is a phase 1 chore done in one commit — `build-site.mjs` becomes
`tools/build/build-site.mjs` then, not before.

## itch deployment with butler

`butler` is itch.io's own CLI. It talks **directly to itch.io over HTTPS** — git
is not involved. It diffs against the previous build of the channel, uploads only
what changed, zips the directory itself, and is idempotent.

```bash
node tools/build/build.mjs --target=web --dest=itch --game=vipera
node tools/publish/deploy-itch.mjs --game=vipera            # builds, then pushes
node tools/publish/deploy-itch.mjs --game=vipera --dry-run
```

`deploy-itch.mjs` is the wrapper: it reads `itch.user` / `itch.project` from the
manifest, pushes the `html5` channel, stamps the build with the commit it was
made from, and refuses to push what it has not built.

- **Auth**: `butler login` once locally, credentials in `~/.config/itch`. That
  is the whole story today — `BUTLER_API_KEY` in the environment is butler's
  other route and is what a build machine would use, if one ever runs.
- **One channel, `html5`.** A channel name containing `html` marks the build as
  playable in the browser, and an itch page lists every channel's upload side by
  side — so a second, staging channel puts two indistinguishable entries in
  front of a visitor. The repo pushed to `html5-dev` at first and it bought
  nothing `node tools/lab/serve-site.mjs` does not already give locally.
  Decided 2026-09-08, after `vipera` shipped its first build.
- **What butler cannot do**: edit the page. Title, description, tags,
  screenshots, embed size and the *play in browser* checkbox have no public
  API — they are set by hand, once per game. `tools/publish/store-meta.mjs`
  generates the text from the manifest so it is only ever copy-pasted.

## CI — one system, and a Makefile

**Vercel owns the web.** The project points at this repo, production branch
`main`, build command `node tools/build/build-site.mjs`, output directory `dist/site`.
No install step, no dependency, no framework preset — it is one Node script over
the repo's own files.

- Every push to `main` redeploys the site **and** the games together.
- Every pull request gets a **preview URL** — openable on a phone, shareable for
  playtests, nothing signed and nothing reviewed. This is the most profitable
  mechanism in this document, and it costs one Vercel setting.
- Adding a game updates the hub by itself: the cards are generated from the
  manifests.

**Nothing else runs in CI, and that is not a design choice.** GitHub Actions was
wired for what Vercel cannot run — `butler`, later Gradle and fastlane — and it
never executed once: all 11 runs from 2026-09-08 onward were refused with *"the
job was not started because your account is locked due to a billing issue"*, and
every job reported `steps: 0`, so no runner was ever allocated. Not a
consumption problem either — the repo is public, so standard runners are free,
and the account showed $0 metered and nothing due. The two workflows were
deleted on 2026-09-10 rather than left red, and what they did became a
`Makefile` at the repo root, run by hand:

| command      | what it does                                                        |
| ------------ | ------------------------------------------------------------------- |
| `make check` | `mdformat`, then `update.mjs` — the three gates, before a commit    |
| `make push`  | check, refuse a dirty tree, `git push`, then publish the 13 to itch |
| `make itch`  | re-publish to itch without pushing                                  |
| `make site`  | assemble `dist/site` locally                                        |
| `make serve` | the dev loop, with reload on save                                   |
| `make meta`  | the itch page copy, one file per game                               |
| `make shots` | the eleven captures of every game, `GAME=<slug>` for one            |
| `make map`   | the eleventh alone — the level map, on a board the tool climbs      |

`make push` orders the two halves on purpose: the commit goes to the remote
first, so the `<day>-<short sha>` stamp `deploy-itch.mjs` writes names a commit
someone else can fetch. A dirty tree is refused outright, because it would ship
as `-dirty` and trace back to nothing. Re-enabling Actions later means restoring
two files and deleting nothing — the Makefile targets are the same commands.

**Prerequisite, resolved**: `.gitignore` ignores `assets/` today, which would stop
a build machine from ever re-embedding a sound, regenerating an icon or shooting
a screenshot.
`assets/` is now tracked — 52 MB over 324 files, comfortably inside GitHub's
limits, **no Git LFS needed**. Untracking it is a one-line `.gitignore` change
plus one commit.

## Web portals

A portal is a fourth `platform` implementation — the same slot MRAID occupies.
Once the web target exists, the code cost is roughly a day each. The obstacle is
access, not engineering.

| portal     | access                   | requirements                                                          |
| ---------- | ------------------------ | --------------------------------------------------------------------- |
| Newgrounds | open, upload immediately | none, SDK optional                                                    |
| CrazyGames | submit, QA review        | SDK required, no outbound links, no ads of your own                   |
| Poki       | curated, they select     | SDK required, strict QA, negotiated rev-share, sometimes exclusivity  |
| GamePix    | submit, QA review        | SDK required, 50% of net ad revenue, non-exclusive, no outbound links |

All of them monetize with **their** ad SDK and pay a revenue share, which is what
makes `Platform.ads` worth abstracting now rather than later. They also require
`gameplayStart()` / `gameplayStop()` so they know when it is safe to interrupt.

Newgrounds is the place to shake down the adapter. CrazyGames is the first real
reachable traffic. Poki is a goal, not a checkbox.

**GamePix is the first portal adapter written** (2026-11-17, a trial with
`foldiers`): `packages/platform/gamepix.js`, built with
`build.mjs --target=web --dest=gamepix` and zipped by `make gamepix GAME=<slug>`.
It does not go through a `Platform.ads` interface yet — the adapter asks its
own SDK for the interstitial between two rounds, and exposes
`Ad.interstitial` / `Ad.rewarded` for the day the meta layer's offers are
wired to a real network.

`foldiers` was approved for distribution on 2026-11-21, but **without the SDK
integration approval** ("consider submitting a new package to add SDK
integration"), with no reason given. The build was re-checked on 2026-12-08
against the SDK v3 guide — manual lifecycle, idempotent `pause` / `resume`
that mute every sound, `localStorage` read key by key, interstitial at a
natural break — and two things were added: the `happyMoment` / `sadMoment`
signals, one per finished round, and the store URLs emptied in the portal
builds. The SDK integration is also a box to tick on the game's dashboard
page ("SDK integration"), which the trial upload may not have had.

**CrazyGames is the third adapter** (2026-12-10):
`packages/platform/crazygames.js`, the HTML5 SDK v3, built with
`build.mjs --target=web --dest=crazygames` and zipped by
`make crazygames GAME=<slug>`. Same shape as Poki's: `gameplayStart` /
`gameplayStop` on the one question "is the player playing", a `midgame` ad
at the start of a round that follows a finished one (the SDK caps it at one
per 3 minutes and answers `adCooldown` before that), the round held from the
ask but the sound cut only once the ad has started, `happytime` on a
three-star level only, the portal's `muteAudio` honoured live, and ENGLISH
as the default language whatever the browser says (the shell picks the
language as it loads, before the SDK answers, so the portal's locale is not
used; the player's own switch in OPTIONS still wins). The portal's mute goes
through the motor's own switches (`Sound.setMuted`, `Music.setMuted`,
wrapped), since a suspended audio context is woken again by the first
gesture. **The save is mirrored into the SDK's data module** — CrazyGames'
Automatic Progress Save does not cover an iframe game's localStorage (their
support, 2026-12-10): one item, `newrare`, a stamped snapshot of every
`Store` key, pushed on every write; at load a cloud save newer than the
local one is written back into localStorage and the page reloads once. At
submission, the progress question is answered *Yes, using the Data Module
from the CrazyGames SDK*. Nothing is said on a focus loss: the portal says it
itself. On localhost the SDK runs in its `local` environment and simulates
the ad. What the portal asks beyond the code (docs.crazygames.com,
2026-12-10):

- **content aimed at kids is a rejection reason** — the site is 13+ and
  PEGI 12; a game is submitted as all-ages, never as a children's game;
- **Basic Launch** (no ads, no revenue, SDK optional) comes first, **Full
  Launch** (ads, revenue share) only once CrazyGames selects the game;
- portrait is accepted, shown with art in the side bands (Delta 9, as on
  Poki), but the text is judged in a 16:9 iframe down to 907x510 — the frame
  is then 287 px wide, so a game with small words is a poor first pick;
- covers 1920x1080, 800x1200 and 800x800, and a preview video of 15–20 s,
  silent, in 1080p 16:9 AND 2:3, its first frame the cover;
- no store link and no cross-promotion; English required; payout monthly from
  EUR 100, by wire or PayPal.

Their submission checklist, as the user received it (2026-12-10), and where
each line stands for a build of this repo:

| checklist line                                                   | how it is met                                                                                                                           |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| loads and plays in desktop Chrome within 20 s, no errors         | one self-contained file, playable 0.6 s after load on localhost, no console error (echomaze)                                            |
| tested and works on mobile, or marked desktop only               | the web build is portrait-first; checked in a 390x844 touch viewport                                                                    |
| default language is English                                      | `CONFIG.web.lang = "en"` in the adapter                                                                                                 |
| the first minute makes it clear what to do, minimal reading      | the first launch opens on level 1 under the Help card (one sentence, the animated demo)                                                 |
| someone other than you has tested the game start to finish       | done: the games were played start to finish by other testers (the user, 2026-12-10)                                                     |
| not an asset template or a clone; rights to all code, art, sound | code written here, art painted for the studio, sfx CC0 or public domain, every music track free with its licence (the user, 2026-12-10) |

## android

**Scope narrowed on 2026-09-10: this is the only phase still tracked in
[TODO.md](../TODO.md).** The meta layer, the web portals and the measurement
gate below were parked — the reasoning is kept here in case one comes back, but
none of them is on the list any more. Android does not need the meta layer:
the web directory Capacitor wraps already carries `packages/webshell`, so the
app gets the same start screen, options and FR/EN switch as the site.

`--target=android` produces a web directory, `gen-native.mjs` turns the manifest
into a Capacitor project, Gradle produces a signed `.aab`, and `fastlane supply`
uploads it.

**Built, and run through on `radiam` on 2026-09-10.** The three pieces exist:
`--target=android` in `build.mjs`, `packages/platform/capacitor.js` and
`tools/publish/gen-native.mjs`, wrapped by `make android GAME=<slug>`. The
unsigned bundle is 4.1 MB.

```bash
make android GAME=radiam                      # the three commands below, in order
node tools/build/build.mjs --target=android --game=radiam
node tools/publish/gen-native.mjs radiam      # → native/radiam/ (android/)
cd native/radiam/android && ./gradlew bundleRelease
```

`native/<slug>/` is a **build output**, gitignored the way `dist/` is: every
file in it is derived from `games/<slug>/manifest.json`, from
`assets/image/icon/<slug>.png` and from the android build, so it is regenerated
rather than edited. What `gen-native.mjs` owns beyond `npx cap add android`:

- **the manifest → the project**: `appId`, app name, version pair, the theme's
  background colour, and the `web` block the menu is translated in, all from
  the one file that describes the game;
- **the launcher icon**, from the square painting, which fills the 72dp a
  launcher shows of an adaptive icon: the foreground is the painting whole,
  re-cut at 72dp per density, under the 16.7% inset that lays it over the
  mask (`fitForeground`). It was shrunk to 66% on top of that inset once, and
  read as a small picture inside its icon on every phone; the mask takes the
  painting's corners, as it does every app's — plus the 512×512 the Play
  listing asks for, in `native/<slug>/store/`;
- **no splash bitmaps.** `@capacitor/assets` answers a splash source with 56
  files and 17 MB of upscaled PNG for a 1.4 MB game, and Android 12 and up
  ignore every one of them; the launch screen is the theme's own colour;
- **the patches Capacitor cannot know**: portrait lock (the motor has no
  landscape layout), API level and the AGP that compiles it (the scaffold is a
  year behind Play's target-API rule — 36 and AGP 8.9.1 today), and a release
  signing config reading `android/keystore.properties`, which is never
  generated and never committed. No keystore means an unsigned bundle and a
  line saying so, not a failure three minutes in.

The one thing the android target does **not** fork is the game: it is the web
build — `packages/webshell`'s menu, options, FR/EN switch and pause — with
`packages/platform/capacitor.js` in section 4 instead of `web.js`. That adapter
owns exactly what a browser tab has no equivalent of: the hardware back button
(dispatched as ESCAPE, which the web shell already handles, and an app exit
when nobody takes it) and `appStateChange`, so the loop and the music stop when
the app goes to the background or the screen locks.

Friction points, all one-time:

- **Keystore**: one for the studio, one key alias per game (the slug), never
  committed, backed up off the machine that signs with it. Losing it costs an
  app its updates. Where it is and what unlocks it is written once in
  `~/.newrare/signing.properties`, outside the repo — `gen-native.mjs` copies
  it into each generated project with that game's alias, because
  `native/<slug>/` is a build output `--clean` deletes. There is no CI to hold
  it as a secret today — see *CI — one system, and a Makefile*.
- **Play Console listing created by hand**, once per app: store listing,
  screenshots, content rating questionnaire, *Data safety* form, privacy policy
  URL, public support email, target API level.
- **fastlane supply** needs a Google Play **service account** JSON with API
  access. Expect the very first `.aab` to require a manual upload through the
  console before the API accepts subsequent ones.
- ~~**The closed-test rule applies.**~~ It does not, for this account: the
  12-testers / 14-consecutive-days closed test gates a personal account's
  **first** production release, and the newrare account already has an app in
  production — production access is granted per account, not per app. Verified
  against the account on 2026-09-10; the console's *Production* page is the
  authority if that ever changes.
- ~~**Identity verification** and a **public developer address**.~~ Done: the
  account is active and publishing.
- An offline Capacitor game does not trip the "webview wrapping a website"
  rejection — all assets are embedded.

**What fastlane buys, given the listing is manual.** Creating the app is manual;
everything after it is not. fastlane bumps the `versionCode`, builds and signs the
`.aab` without exposing the keystore, uploads to a track, and **promotes a build
between tracks** in one command — which you will run on every cycle of the
12-tester test. `fastlane supply` also updates descriptions, screenshots and
changelogs from text files once the app exists. Only app creation, the content
rating questionnaire and the *Data safety* form stay irreducibly manual.

## Ads on the native app

The SDK can be integrated before publication, but full serving requires the Play
listing to exist (AdMob links the app to verify it) plus an `app-ads.txt` at the
root of the developer domain declared in the listing.

- **Formats**: rewarded (continue / second life) and interstitial (between runs).
  No banner — it eats the portrait canvas.
- **Wiring**: the game calls `Platform.ads.rewarded()`; the Capacitor adapter
  maps it to AdMob, the web adapter to the portal SDK, the playable adapter to
  nothing.
- **Consent is mandatory**: a TCF-certified CMP (Google's UMP SDK qualifies) is
  required to serve personalized ads to EEA/UK traffic.
- **Children**: declaring an under-13 audience puts the app under the Families
  policy — self-certified ad SDKs only, no personalized ads, lower eCPM.
- **Economics**: in casual, eCPM only pays with volume. That is precisely why itch
  and the portals come first — they filter which games deserve the store cost.

## Decisions

| question            | decision                                                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/` in git    | tracked, no LFS (52 MB / 324 files)                                                                                                                                    |
| site stack          | static HTML/CSS, no build of its own                                                                                                                                   |
| site location       | **monorepo** — `site/` in this repo, built by `tools/build/build-site.mjs`, deployed by Vercel                                                                         |
| hosting             | Vercel, games under `/games/<slug>` of the site                                                                                                                        |
| domain              | `newrare.app` — registered at OVH, DNS zone at OVH, pointed at the Vercel project (apex `A`, `www` `CNAME`); support address `contact@newrare.app`, an OVH redirection |
| itch account        | `newrare`, personal                                                                                                                                                    |
| itch structure      | one project per game, plus a collection                                                                                                                                |
| Play account        | `newrare`, personal → the 12-testers / 14-days rule applies                                                                                                            |
| bundle id namespace | `com.newrare.<slug>`                                                                                                                                                   |
| CTA fallback        | newrare domain, replacing `52-entertainment.com` in the template + 9 games                                                                                             |

## The manual surface

Automation stops where the platforms offer no API. Knowing exactly where saves
building tools that cannot exist.

**Once, before the store phase:**

- ~~Buy the domain and attach it to the Vercel project.~~ Done: `newrare.app`,
  bought at OVH and pointed at the existing project. `SITE.url` in
  `tools/publish/store-meta.mjs` is the one place that address is written.
- ~~A public support address.~~ Done: `contact@newrare.app`, an OVH redirection
  to the personal Gmail, quoted in `site/index.html` and `site/privacy.html`.
- Publish the privacy policy page and `app-ads.txt` on the domain.
- Clear Play identity verification and set the public developer address.
- Create the AdMob account, tax and payment profile, and configure the CMP.
- Recruit twelve testers with twelve distinct Google accounts.
- Keep the credentials somewhere: the Google Play service account JSON and the
  keystore. There is no CI to hold them as secrets, and `butler` is already
  logged in locally. (Vercel needs no secret — it builds from the repo.)

**Once per game, forever:**

- The itch page — title, description, tags, screenshots, embed size, *play in
  browser*, *mobile friendly*. `store-meta.mjs` generates the text; pasting it is
  manual. No public API exists.
- The Play app — creation, content rating questionnaire, *Data safety* form, and
  the first `.aab` uploaded through the console.
- The AdMob ad units and their link to the listing.
- Portal submissions (Newgrounds, CrazyGames, Poki) — uploads and QA rounds.
- Delivering the playable file to the ad network's console.
- Choosing which moments to capture: `shoot-screens.mjs` shoots every level
  of the first two biomes at the middle of its round, the map, the village
  and each tab of every village door, and knows how far its scripted pilot
  can survive,
  but not which frame sells the game. Play also imposes a 512×512 icon and a
  1024×500 feature graphic.
- The content itself: design, tagline, icon artwork, translations.

**Fully automatic, per game:** the site and web deploy, the itch build and
`butler push`, the playable build, the preview URL of every PR, and every check.

## Phasing

1. ~~**Extract** `engine` / `shell` / `platform`~~ — **done.** `packages/` holds
   the motor, `tools/build/build.mjs --check` asserts the null diff on 13 units, the CTA
   URLs point at the newrare site, and `assets/` is untracked from `.gitignore`.
   What remains of this phase: reorganize `tools/` into `lab/ build/ publish/`,
   retire `check-motor.mjs`, and make the manifests the source of the two
   catalogues — **all done.** `tools/` is split into `lab/ build/ publish/`,
   `check-motor.mjs` is gone, and `tools/build/gen-catalogues.mjs` writes
   `site/games.js` and the root gallery from `games/<slug>/manifest.json`.
1. ~~**`proto`** — the target, `packages/devtools/`, `tools/lab/serve.mjs`~~ —
   **built, then removed.** It did prove the extraction (the engine ran outside
   the playable shell with no fork, through one `window.__PROTO__` handle), but
   nobody used the panel and the word "proto" made *prototype* mean "a game on
   the motor". A prototype is now a raw page in `prototype/` — see
   [prototype](#prototype--the-validation-loop-outside-the-motor). Iteration on a
   game happens on the web build, `node tools/lab/serve-site.mjs`.
1. **The site, in this repo, deployed by Vercel** — the page and
   `tools/build/build-site.mjs` are **done**; what remains is the Vercel project (repo,
   branch, build command, output directory), the custom domain, and generating the
   catalogue from the manifests instead of `site/games.js`. Push-to-deploy and
   preview URLs from here on.
1. **The web adapter, deployed twice** — one game (`vipera`) on the site *and* on
   itch. `frame-web`, the `Store` memory fallback, `cta: false`, `butler push` in
   Actions. One code cost, two destinations, and the whole deployment loop is
   bought.
1. **`packages/meta`** — the rest of the meta layer: progression, an online
   leaderboard, accounts. The start screen, the options and the FR/EN switch
   already ship in `packages/webshell` (local-only), and OPTIONS is the panel a
   backend plugs into — designed and iterated on the site, where every fix is
   live in a minute.
1. **All nine games public**, on the site and on itch. This is the measurement:
   real retention and replay rate, for free, before committing any investment.
1. **Portals** — Newgrounds to shake down the adapter, then CrazyGames for
   volume. Real traffic to separate the games that work from the rest.
1. **android**, then backend / IAP / ads — **only** for the games that phases 6
   and 7 validated.

Native comes last on purpose: the cost of the stores is only paid for games that
have already proven something.

## Shipping a new game, once all of this exists

1. `prototype/<slug>.html` — a raw page, no motor. Play it and decide.
1. If the idea holds: the four sources in `games/<slug>/`, `manifest.json` with
   `"targets": []`, then the SKIN, the intro sentence, the sounds and the icon
   artwork; extend `targets` as the game earns each outlet.
1. Open the PR — the checks run and Vercel posts a preview URL. Play it on a
   phone.
1. Merge — site and games redeploy. The hub card appears from the manifest.
1. Tag — production site and the `html5` channel go live. That is the entire web
   release.
1. Create the itch page by hand, once.
1. Portals and the store only if the numbers justify them.
