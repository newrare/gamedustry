# Newrare — the game factory

A prompt-friendly **motor** (shared shell) plus the tooling around it: one source
per game, several outlets.

| target       | what it is                                      | status                 |
| ------------ | ----------------------------------------------- | ---------------------- |
| **playable** | one self-contained HTML for ad networks (MRAID) | built from `packages/` |
| **web**      | the newrare site (and later itch.io)            | `--target=web`         |
| **android**  | a Capacitor build for Google Play               | planned                |

The plan of record for the deploy side of each target is
[docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md). Everything below
describes what exists now: the motor, the playable and the web build.

Every playable has the same skeleton, so the skeleton is written once:

- **Portrait design space** — 720 × 1280, letterbox-scaled; canvas *and* DOM
  overlays share the same coordinates.
- **Animated intro** — logo, title, one-line pitch and a CSS how-to-play demo
  (`tap` / `hold` / `drag` / `swipe` / `aim`).
- **HUD** — big eased score, timer, two free slots, kept clear of notches and
  camera cut-outs.
- **Game-view overlay** — comic callouts for the moments, a dramatic edge
  glow, and `Notify`, the one notification chip every game and every screen
  informs with.
- **Persistent CTA bar** — install button on screen for the whole round, lifted
  above the home indicator.
- **Fx layer** — particles, rings, screen shake, flash, hit-stop.
- **Cinematic end screen** — score count-up with confetti, star rating,
  cascading stat rows, a big install CTA and a small replay link.

**A new game only writes `CONFIG`, `ASSETS` and its `Game` module.**

Each creative ships as a **single, self-contained `index.html`**:

- One HTML file, **under 5 MB** (many networks cap at 2–5 MB).
- **Vanilla JavaScript and CSS, inlined** — no build step, no bundler, no
  external requests. What you see is what the ad network gets.
- **Assets embedded** as base64 data URIs (see [docs/ASSETS.md](docs/ASSETS.md)).

## Repository layout

```
gamedustry/
├── index.html                ← gallery + motor overview (open this first)
├── README.md                 ← you are here
├── CLAUDE.md                 ← instructions for AI-assisted game creation
├── Makefile                  ← check / push / itch / site / serve — there is no CI
├── vercel.json               ← the deploy settings, in the repo and not a dashboard
├── site/                     ← the public newrare site (static, deployed by Vercel)
│   ├── index.html            ← studio page: playables, store apps, studio, legal
│   ├── privacy.html          ← the privacy policy, a store prerequisite
│   ├── style.css  script.js  ← no framework, no web font, FR/EN in one toggle
│   ├── analytics.js          ← Vercel Web Analytics, inert off the deployed site
│   ├── games.js              ← the playable catalogue the page renders
│   ├── app-ads.txt           ← authorized ad sellers; empty until AdMob ships
│   ├── image/                ← site art + store-app screenshots
│   └── newrare-website/      ← the previous site, kept for reference, not published
├── packages/                 ← THE MOTOR, stored once, shared by construction
│   ├── engine/
│   │   ├── engine.js         ← section 3: frame, input, loop, audio, RNG, Fx
│   │   └── bootstrap.js      ← section 7: the frame pipeline and wiring
│   ├── platform/
│   │   ├── mraid.js          ← section 4: MRAID, CTA, visibility, tracking
│   │   └── web.js            ← section 4 for the web target: no MRAID, no store
│   ├── shell/
│   │   ├── motor.css         ← the shared stylesheet
│   │   ├── shell.js          ← section 5: states, HUD, overlay, intro, end
│   │   └── script-open.js    ← the IIFE open and close
│   ├── webshell/             ← web only: six views, six cards, one wallet band
│   │   ├── view.js  view.css ← what a view is, what a modal is, the stack
│   │   ├── menu.js  menu.css ← the title screen, the ranking, options, help
│   │   ├── levels.js  .css   ← the map, the 30 levels, the stars
│   │   ├── meta.js  meta.css ← the wallet, the rewards, the ceremonies
│   │   ├── album.js          ← the collection, the machine, the shop
│   │   └── daily.js          ← the daily road: a house of the village
│   └── frame-web/            ← web only: the desktop dressing around the frame
├── template/                 ← the skeleton, itself a build unit
│   ├── page.html  skin.css  game.js
│   └── game-template.html    ← GENERATED, for reading the whole thing at once
├── games/<slug>/             ← page.html · skin.css · game.js · manifest.json
│   │                           index.html is GENERATED from those + packages/
│   ├── spinshock/index.html       ← Spinshock (tap on the impact, shockwave)
│   ├── chainring/index.html       ← Chainring (timing tap)
│   ├── blight/index.html          ← Blight (aim & shoot)
│   ├── bouncetry/index.html       ← Bouncetry (aim, ricochet, tap: switches on)
│   ├── orbinity/index.html        ← Orbinity (gravity slingshot)
│   ├── triverse/index.html        ← Triverse (swipe between lanes)
│   ├── vipera/index.html          ← Vipera (tap to swerve, grow, dodge)
│   ├── arcider/index.html         ← Arcider (hold a side, race 20 pilots)
│   ├── echomaze/index.html        ← Echomaze (one look, then echolocate)
│   ├── gearball/index.html        ← Gearball (unlock the gates, steer the electric marbles)
│   ├── pawko/index.html           ← Pawko (drop waves of balls, play a card between)
│   ├── stratideck/index.html      ← Stratideck (drag a card onto a hidden enemy, rank wins)
│   ├── radiam/index.html          ← Radiam (turn a ring, line up three)
│   └── slipdeck/index.html        ← Slipdeck (swipe to sort, poker hands)
├── prototype/                ← one raw HTML page per idea: no motor, no build
├── lab/                      ← standalone tools; a new one starts from _template
│                                (index.html is the back office: make lab)
├── assets/                   ← source art & audio (not shipped; embed instead)
│   ├── audio/                ← one medium, two roles
│   │   ├── music/            ← one looping background bed per game
│   │   └── sfx/              ← the effect library every game picks its clips from
│   ├── image/                ← every picture, filed by who consumes it
│   │   ├── master/           ← the painted masters, 2 MB PNGs, shipped nowhere
│   │   ├── embed/            ← their WebP cut, embedded in every build as CONFIG.art
│   │   ├── object/           ← the cuts of each game's object sheets
│   │   ├── brand/            ← the studio mark the title screen signs itself with
│   │   ├── icon/             ← one app icon per game, embedded on its intro
│   │   │   └── thumb/        ← 320 px cuts, the only assets the gallery loads
│   │   ├── screen/           ← 10 gameplay screenshots per game, the raw captures
│   │   ├── google/           ← cut to Play's specs: <lang>/ galleries + feature/
│   │   ├── itch/             ← the 630x500 cover, <lang>/ — itch reuses the gallery
│   │   └── gear/             ← grey cogs laid over a shot when composing a card
│   └── motor/                ← what the motor reads, shared by all thirteen
│       ├── font/             ← six OFL faces, embedded by the web target only
│       ├── lucide/           ← the pictogram pack Icon.draw tints
│       └── svg/              ← finger.svg, the demo hand every intro uses
├── tools/
│   ├── lib/parts.mjs         ← the single definition of the file's regions
│   ├── lib/serve.mjs         ← the lab servers' HTTP plumbing: 127.0.0.1, Host check
│   ├── build/                ← assemble
│   │   ├── build.mjs         ← a game: --target=playable|web, --check
│   │   ├── build-site.mjs    ← site/ + the web builds into dist/site/, every page in /… and /fr/…
│   │   ├── site-guide.mjs    ← the site's guide pages (/guide/<slug>), from assets/guide/
│   │   ├── gen-guides.mjs    ← each game's own guide read out of its build → assets/guide/ (--shoot: pictures)
│   │   ├── gen-catalogues.mjs← the two catalogues, from the manifests
│   │   ├── extract.mjs       ← the one-shot that split the motor out of the games
│   │   └── check-size.mjs    ← verify files stay under the size budget
│   ├── update.mjs            ← THE command after any change: build, check, what's left
│   ├── publish/              ← ship it
│   │   ├── deploy-itch.mjs   ← butler push, target read from the manifest
│   │   └── store-meta.mjs    ← the itch page copy, generated from the manifest
│   ├── lab/                  ← author and inspect
│   │   ├── serve-site.mjs    ← the site, locally, rebuilt on save
│   │   ├── serve-lab.mjs     ← every lab page on one port, behind a back office
│   │   │                        (make lab — the four tools below proxied, localhost only)
│   │   ├── embed-asset.mjs   ← encode an image/sound into a data URI
│   │   ├── embed-icon.mjs    ← encode a lucide icon into ASSETS.images
│   │   ├── encode-art.mjs    ← masters + the manifest's art.objects → assets/image/embed/ (WebP)
│   │   ├── shoot-screens.mjs ← replay each game headless into assets/image/screen/
│   │   ├── cut-objects.mjs   ← a sheet of objects → one transparent PNG each
│   │   │                        (assets/image/master/<slug>-object-*.png → assets/image/object/)
│   │   ├── shoot-store.mjs   ← shoot lab/store-card.html into assets/image/<store>/
│   │   │                        (the listing images, FR and EN of each)
│   │   ├── serve-store.mjs   ← the server lab/store-card.html composes over
│   │   │                        (make store — lists the assets, takes the saves)
│   │   ├── scan-events.mjs   ← every callout / notification / cue a game fires,
│   │   │                        read off its own game.js (a table, or --json)
│   │   ├── serve-events.mjs  ← the server lab/game-events-*.html play them over
│   │   │                        (make events — the list, inside the real build)
│   │   ├── apply-events.mjs  ← write a beat changed on that bench back into
│   │   │                        game.js; re-cuts a clip from assets/audio/sfx/
│   │   ├── index-sfx.mjs     ← assets/audio/sfx/ read back into index.json —
│   │   │                        durations, categories, packs (make sfx; --list)
│   │   ├── rename-sfx.mjs    ← the one-shot that named the library
│   │   │                        <category>-<descriptor>-<NN> (a record, like extract)
│   │   ├── scan-text.mjs     ← every word a game shows a player, read off its
│   │   │                        manifest, game.js and page.html (table, --json)
│   │   ├── serve-text.mjs    ← the server lab/game-text.html proofreads over
│   │   │                        (make text — EN and FR, every screen)
│   │   ├── apply-text.mjs    ← write a corrected string back into whichever of
│   │   │                        the three files holds it, mirrors included
│   │   ├── bench-pop.mjs     ← what a callout costs, on an emulated phone
│   │   ├── bench-raster.mjs  ← layer raster cost; and why it can't stand in
│   │   │                       for a phone (use ?perf=bench for that)
│   │   └── bench-audio.mjs   ← does the audio graph grow while a game plays
│   ├── publish/              ← deploy (empty until phase 4)
│   └── test/
│       └── views.mjs        ← the web shell's views and cards, in a real build
└── docs/
    ├── ENGINE.md             ← the motor: layout, APIs, contract  ← START HERE
    ├── ARCHITECTURE.md       ← how a game file is structured (the 7 sections)
    ├── CREATING_A_GAME.md    ← step-by-step recipe + prompt patterns
    ├── ASSETS.md             ← embedding images/sounds, staying under 5 MB
    ├── MUSIC.md              ← one track, several beds: the sections procedure
    ├── LEVELS.md             ← the 30-level map, the stars, the progression
    ├── VIEWS.md              ← the web shell: the views, the cards, one band
    ├── META.md               ← the wallet, the album, the shop, the daily road
    ├── ARMY.md               ← the barracks: the cards a player owns, and what a battle costs
    ├── AD_NETWORKS.md        ← MRAID, the CTA, per-network notes & QA
    ├── INDUSTRIALIZATION.md  ← the four targets, the build, the deploy, the phasing
    ├── MARKETING.md          ← what a game earns, and how it finds players
    └── AUDIT.md              ← the 2026-09 code audit: findings, fixes, order
```

The running task list is [TODO.md](TODO.md).

## Quick start

**Everything routine is a make target.** GitHub Actions never ran on this repo
(see [docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md), *CI*), so the
`Makefile` at the root holds what it would have done. Vercel still redeploys the
site by itself on every push to `main`.

```bash
make check     # mdformat, then the three build gates — before a commit
make push      # check, refuse a dirty tree, git push, publish the 13 to itch
make itch      # re-publish to itch without pushing
make site      # assemble dist/site locally
make serve     # the dev loop, reload on save
make lab       # every lab page behind one back office, http://localhost:8095/
make meta      # the itch page copy, one file per game
make shots     # the eleven captures of every game — add GAME=radiam for one
make map       # just the eleventh, the level map — renumbers none of the ten
make android GAME=radiam   # the signed .aab for the Play Console
```

The individual commands below are what those targets run; reach for one when a
target tells you which step failed.

**Browse** — open the landing page:

```bash
open index.html                              # macOS
```

**Build the games** — `index.html` is a build output, so rebuild after touching
any source:

```bash
node tools/build/build.mjs                   # every game + the template
node tools/build/build.mjs --game=chainring
node tools/build/build.mjs --check           # assert artifacts match sources
node tools/build/gen-catalogues.mjs          # the two catalogues, from the manifests
```

**Build a game for the web** — same motor, same game, no ad glue: the intro
becomes a menu (PLAY / LEADERBOARD / OPTIONS / HELP, plus one entry per extra
mode a game declares in `web.modes`), the how-to-play demo moves into the Help
panel, and the install CTA is gone, so its band goes back to the play area:

```bash
node tools/build/build.mjs --target=web                  # → dist/web/
node tools/build/build.mjs --target=web --dest=itch      # → dist/itch/<slug>/
```

The two destinations differ in shape, not in content. `dist/web/` is the split
build the site ships: the motor is one hashed file every game links, and the
assets are files instead of base64, so opening a second game re-downloads
neither. `dist/itch/<slug>/` is one self-contained document again — an itch
project is uploaded alone, so it has no one to share a cache with.

**Publish to itch** — butler pushes the build; the page copy is generated and
pasted by hand, because itch has no public API for a page:

```bash
node tools/publish/deploy-itch.mjs --game=vipera --dry-run
node tools/publish/store-meta.mjs --game=vipera
```

**Build a game for Google Play** — the same web build inside a Capacitor
WebView (same menu, same options, same FR/EN switch), with
`packages/platform/capacitor.js` as section 4: the hardware back button and the
app going to the background are all it adds. One command does the three steps:

```bash
make android GAME=radiam                     # build → native project → .aab
node tools/build/build.mjs --target=android --game=radiam   # → dist/android/<slug>/
node tools/publish/gen-native.mjs radiam     # → native/radiam/, from the manifest
node tools/publish/store-meta.mjs --game=radiam --play      # the Play listing form
node tools/publish/store-meta.mjs --all --play --html       # → dist/meta/<slug>-play.html + index.html
```

The `--html` pages are the console walked through in its own order — create
the app, upload the bundle, app content, store listing, graphics, settings,
release — every field a box with a Copy button and its length against Play's
limit, every picture shown beside the file to upload, and what is still
missing in red. The full description is the itch page's sales copy
(`itch.page.en`), the category comes from `itch.genre`.

`native/<slug>/` is a build output like `dist/`: everything in it is derived
from `games/<slug>/manifest.json`, from `assets/image/icon/<slug>.png` and from the
android build, so it is gitignored and never edited by hand. A game reaches
this target by listing `android` in its `targets` and filling the `android`
block of its manifest (`appId`, `versionName`, `versionCode`).

**Signing — one keystore for the studio, one key alias per game.** One file to
back up instead of thirteen, and a key that leaks is replaced for its own app
alone. Where it is and what unlocks it is written once, outside this repo;
`gen-native.mjs` copies it into each generated project with that game's alias,
because `native/<slug>/` is deleted by `--clean`:

```bash
keytool -genkeypair -v -keystore ~/keys/newrare.keystore \
  -alias radiam -keyalg RSA -keysize 4096 -validity 10000

cat > ~/.newrare/signing.properties <<'EOF'
storeFile=/Users/<you>/keys/newrare.keystore
storePassword=<the password typed above>
EOF
chmod 700 ~/.newrare ~/keys && chmod 600 ~/.newrare/signing.properties ~/keys/newrare.keystore
```

Without that file the bundle still builds — unsigned, and Gradle says so. The
passwords are stored in clear, which is what a build secret is: readable by
anything running as you. FileVault covers a stolen machine, the `chmod` covers
the other accounts on it, and Play App Signing covers the rest — this is only
the *upload* key, so a leaked one is revoked and replaced. **Losing it is the
unrecoverable case**, hence:

```bash
# back the keystore up to a password vault. Attach the file itself if the
# vault takes attachments; base64 is only for a vault that takes text.
base64 -i ~/keys/newrare.keystore | pbcopy
pbcopy < /dev/null                           # then clear the clipboard

pbpaste | base64 -d > newrare.keystore       # restoring, later
shasum -a 256 ~/keys/newrare.keystore        # record it, to verify a restore
```

The keystore is useless without its passwords and its alias list, so store the
three together — and back it up again every time a game adds its alias.

**Prototype an idea** — one raw HTML page, no motor and no build; opening it is
the whole loop:

```bash
open prototype/<slug>.html
```

It becomes a game only once the idea is validated, and that conversion is a
separate step — see `CLAUDE.md`, *Three kinds of request*.

**Run a game directly**:

```bash
open games/chainring/index.html
# or serve the folder if your browser blocks file:// features:
python3 -m http.server 8000                  # then visit localhost:8000/games/…
```

**Review what a game says and plays** — the callouts, the notifications and the
sound under each of them are written where the beat happens, one line at a time,
and nobody can review twenty of them by reading nine hundred lines of game
logic. The bench is one list per game: the background bed with its
`CONFIG.music`, then every callout and notification in source order, and one
card per sound clip: the file of `assets/audio/sfx/` it is cut from at the top,
and under it every line of the game that plays it. Each row is fired **inside that
game's own web build**, on the game's own painted backdrop with the menu hidden:
the real `Pop` styles, the real SKIN, the real samples at their own volume and
pitch. The list has two sides — **view** (the `Pop` callouts and the
`Notify.say` notifications) and **sound** (the bed, the sfx
pack, the library and the cues). The juice carries no word and is scanned but
not listed: `Fx.*`, `HUD.punch`, `Overlay.vignette` and `ScreenFx`, which are
effects over the frame rather than notifications.

Each row is editable — the pop's style, the word, the anchor, the file a clip is
cut from and how long the cut is (the whole of `assets/audio/sfx/` opens from
that button, grouped by category, and hovering a row plays it, trimmed to that
length — `/library` on the same server is the whole folder on its own page), the volume,
the pitch — and **Apply
writes it back into `games/<slug>/game.js`**: the argument is spliced in place,
a changed file is re-cut with ffmpeg into `ASSETS.sounds` with its provenance
comment, and the game's patch version moves with it. An argument the game builds
at runtime (`"+" + gain`) is refused by name instead of being overwritten with
the bench's stand-in.

```bash
make events                                  # http://localhost:8092/
node tools/lab/scan-events.mjs vipera        # the same list as text, no browser
node tools/lab/scan-events.mjs --all         # every game, warnings included
node tools/lab/apply-events.mjs vipera --pop 551:style=ultra --dry
```

Every line hands back its own `file:line` on a click, and carries two icons:
*revert*, which puts it back where the source has it, and *trash*, which marks
it for removal — nothing is deleted until Apply, and the mark comes off with the
same revert. On a clip's card the trash takes the clip out of `ASSETS.sounds`
and every line that plays it. Apply is the one way a change leaves the page.

**Dress the store listing** — a store page wants the game sold, not documented:
a raw capture is a dial on a dark background next to twelve other dials on dark
backgrounds. `lab/store-card.html` composes the listing images out of a real
frame of play, the game's own character, two or three of its own objects, its
logotype and its typeface, with **one punchline in the player's language** over
it — four formats, two languages, into `assets/image/google/<lang>/`, and
`assets/image/itch/` for itch, which keeps no language folder:

```bash
node tools/lab/shoot-screens.mjs radiam      # the raw captures, assets/image/screen/
node tools/lab/shoot-store.mjs radiam        # phone 1080×1920, desk 1920×1080, itch 630×500, feature 1024×500
node tools/lab/shoot-store.mjs radiam --format desk --lang fr
node tools/lab/shoot-store.mjs --lines       # print the copy, shoot nothing
```

The punchlines live in `store.copy` in each `manifest.json` and nowhere else —
two to five words, one `<b>word</b>` in the game's accent, auto-fitted so the
same band holds `AIM & FIRE` and `LES ÉCAILLES DEVIENNENT ARMURE`. The number of
lines is the number of screenshots. See
[docs/ASSETS.md](docs/ASSETS.md#the-listing-images-come-from-assetsimagegoogle-and-assetsimageitch).

None of these tools invents artwork: a game missing a piece is skipped and
reported, never shot with a placeholder in the hole.

**Cut a sheet of objects** — an image model asked for a gear draws a wall of
them. `object-` in a master's name marks it as material to cut rather than a
role to ship, and the cutter takes it apart into one transparent PNG per
object, on the sheet's own alpha when it has one:

```bash
node tools/lab/cut-objects.mjs                      # every sheet of every game
node tools/lab/cut-objects.mjs radiam               # → assets/image/object/radiam-gear-NN.png
node tools/lab/cut-objects.mjs --list               # what it would cut, and where
open dist/object/radiam-gear.png                    # the contact sheet, numbered
node tools/lab/cut-objects.mjs radiam-object-gear --adopt 1,4   # → the game's art.objects
node tools/lab/encode-art.mjs radiam                # the adopted two become art
```

The knob that decides everything is `--solid` (default 110): the alpha at which
a pixel is the object rather than its glow. A halo that reaches the next object
welds the two — chainring's 31 rings came back as *one* object before it
existed — and the glow is not lost, it is re-grown out of each object as far as
`--pad`. The sixteen sheets give **577 objects**.

`assets/image/object/` is tracked and ships nothing by itself: everything under
`assets/image/embed/` is embedded in every build of its game, so `--adopt` is
where a cut earns its place — it writes the role into `art.objects` of
`games/<slug>/manifest.json` and moves no file, because a cut exists once and
the choice belongs to the game. Flags, numbers and the reasoning:
[docs/ASSETS.md](docs/ASSETS.md#a-sheet-of-objects-assetsimagemasterslug-object-namepng).

**Re-encode the painted artwork** — after adding or changing anything in
`assets/image/master/`, or any object a manifest's `art.objects` points at. It
writes the WebP the build embeds; see
[docs/ASSETS.md](docs/ASSETS.md#painted-artwork-comes-from-assetsimagemaster-re-encoded-into-assetsimageembed):

```bash
node tools/lab/encode-art.mjs                # every game, skipping what is fresh
```

**Build the public site** — runs the web build, then assembles `site/` and every
game into `dist/site/`, copying each game's icon, screenshots and character out
of `assets/`:

```bash
node tools/build/build-site.mjs
open dist/site/index.html                    # the built site, games included
```

**Work on the site** — the same build, served, rebuilt and reloaded on save:

```bash
node tools/lab/serve-site.mjs                # http://localhost:8090/
```

A game appears on the site as soon as it has `assets/image/icon/thumb/<slug>.png` and
an entry in `site/games.js`; the builder reports the ones it had to skip. This is
the Vercel build command — see
[docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md).

**Create a new game**:

1. Copy the template's sources:
   ```bash
   mkdir -p games/my-game
   cp template/page.html template/skin.css template/game.js games/my-game/
   ```
1. Follow [docs/CREATING_A_GAME.md](docs/CREATING_A_GAME.md) — you edit `CONFIG`,
   the theme tokens and the `Game` module, and leave the engine/shell/ad glue
   untouched.
1. Build and verify it — one command, which is the same one to run after any
   later change. It rebuilds the artifacts and the catalogues, runs the three
   checks, and prints what is left (the itch push, the screenshots, the page
   copy) from what changed in git:
   ```bash
   node tools/update.mjs
   ```
1. Shoot the store screenshots — a scripted pilot plays every game's **web**
   build in headless Chrome (a playable would carry its install CTA into every
   frame) and writes eleven of them to `assets/image/screen/<slug>-NN.jpg`. Each
   shot is aimed at a progression of the round, from the first seconds to the end
   screen, so ten shots are ten different pictures; the eleventh is the **level
   map**, opened on a board the tool climbs first — nine levels cleared, 21 of
   90 stars, one fork taken and one not — through the level layer's own
   `record()`, so the stars and best scores are this game's objective and not a
   picture invented for the shot:
   ```bash
   node tools/lab/shoot-screens.mjs            # all games; add a slug to redo one
   node tools/lab/shoot-screens.mjs --map-only # just the map, nothing renumbered
   ```

node tools/lab/shoot-screens.mjs --doors-only # every village door, one shot a tab
SHOOT_DEBUG=1 node tools/lab/shoot-screens.mjs vipera # what each shot caught

````
1. Shoot the listing images — `lab/store-card.html` dresses those captures with
the game's character, its own objects, its logotype and one punchline per
language, in the four shapes a store asks for. `make store` opens it as an
editor: three layers, every piece dragged onto the card, a magnetic grid, and
a layout that is saved per game and duplicated to the others as the template
for its format.
```bash
make store                                  # compose one by hand, and save it
node tools/lab/shoot-store.mjs              # 13 games, en + fr, all four formats
node tools/lab/shoot-store.mjs radiam --format itch    # just the itch cover
````

## Game catalog

| Game                      | Mechanic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Input          | Round                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------------------- |
| `spinshock` (Spinshock)   | A top spins in a dish; tap on each impact to shockwave the rivals into the walls — they take 3 to 5 slams and keep coming back, the top's colour is the gauge                                                                                                                                                                                                                                                                                                                                                                                                                                         | Timing tap     | Endless / physics dish              |
| `chainring` (Chainring)   | Tap as closing rings hit the bouncing ball; chain a combo multiplier, and keep the combo counter growing: one miss shatters it                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Timing tap     | 30 s + sudden death                 |
| `blight` (Blight)         | Aim & shoot to match 3+ bubbles; rainbow supers chain-detonate, a spreading blight must be cut off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Drag to aim    | 60 s / danger line                  |
| `bouncetry` (Bouncetry)   | The ball breaks coloured glass and flies past dark buttons; a tap lights them solid, which shuts it in a pocket of glass — faster — until the next tap                                                                                                                                                                                                                                                                                                                                                                                                                                                | Drag, then tap | 6 balls / chain                     |
| `orbinity` (Orbinity)     | A ribbon snake orbits a mini planet; tap to snap gravity and fling it along the tangent into the next well                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Timing tap     | 30 s / combo chain                  |
| `triverse` (Triverse)     | Three ropes of light run up the void; swipe to hop the arrow between them, banking gems and dodging mines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Swipe lanes    | Endless / 3 lives                   |
| `vipera` (Vipera)         | A viper carves up an endless burrow; every tap flips the side it swerves toward, only a full-length body is plated, and an unarmoured bite strips it to a stump                                                                                                                                                                                                                                                                                                                                                                                                                                       | Tap to swerve  | Endless / 3 lives                   |
| `arcider` (Arcider)       | Twenty pilots, one neon highway and three finishers; hold a side to lean, overtake through four gates that trim the field, and spend every fork on shield or on speed                                                                                                                                                                                                                                                                                                                                                                                                                                 | Hold a side    | Race / 4 gates                      |
| `echomaze` (Echomaze)     | An electric maze is lit for two seconds, then everything goes dark — walls, mouths and arena alike; a pulse fired into one of its six one-way mouths only ever reveals the wall it just struck, and a spent pulse becomes a one-way valve in the opening it died in                                                                                                                                                                                                                                                                                                                                   | Aim & fire     | 6 pulses / one exit                 |
| `gearball` (Gearball)     | A marble machine: a hopper pours marbles onto rails with slope physics — zigzags, loops, corkscrews, coils, whirlpools, glass tubes and dives behind the machine — through flip-flop switches and a wheel that merges lines, into coloured arrivals; the gates lock at random and a tap opens one before its slots fill (a marble reaching a full gate shatters and costs a heart), and about one marble in ten is electric, steered into the shift's electric arrival for a big bonus and a combo jump. Five biomes, five machines: 1 switch and 2 arrivals up to 6 switches, 6 gates and 6 arrivals | Tap to unlock  | 60 s / 5 hearts                     |
| `slipdeck` (Slipdeck)     | A counted deck deals one card at a time; flick it into the bin or into the hand, and five cards are counted as poker in chips × mult — while a pair under the floor, a cursed card, a fourth bin and a deck running out squeeze from the other side. Paid hands fill a joker gauge that deals a pick of two jokers for a rail of three — some read the deck, some steer it, some bend the picks — and the table explains each new idea the first time it lands                                                                                                                                        | Swipe to sort  | no clock / poker hands, jokers      |
| `radiam` (Radiam)         | Three coaxial plates of coloured beads over twelve fixed rays; drag one and it turns alone, rays that would pay light up under the beads, and the dial cashes them only once it comes to rest — then the hub's meter buys a CHARGE that unzips a whole plate, or a wild NOVA that takes its colour off the dial, and each wave sets off the supers it reaches                                                                                                                                                                                                                                         | Drag a ring    | 40 s / charges & novas              |
| `pawko` (Pawko)           | A pachinko board of brass pegs under a chute and five cards over it; a round is five waves of balls, one card is played before each — pegs turned to fire, ice, bumpers, magnets or bombs for good, double pegs, double gates or a fatter wave for one wave — and a tap picks where the wave falls; every peg touched pays, a hot, cold or charged ball pays more, and the gate a ball ends in adds or takes a bonus                                                                                                                                                                                  | Tap to drop    | 5 waves / cards                     |
| `stratideck` (Stratideck) | A camp of face-down enemy cards on a grid that grows with the level, and your own army dealt four at a time under it; drag a card onto an enemy you can reach and the ranks decide — higher wins, equal both fall, the spy kills the marshal, the sapper alone clears a trap, the scout reveals instead of fighting — a winner comes back to the deck, a loser is gone, and the hidden flag ends the battle in a capture                                                                                                                                                                              | Drag to strike | until the camp or the army is spent |

All of them are built on the same motor: sections 3, 4, 5 and 7 of their scripts
come from the same files in `packages/`, so they are identical by construction.
Look at `games/<slug>/game.js` to see exactly how little a game owns.

## How a game file is organized

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

| #   | Section     | Edit per game? | Purpose                                                            |
| --- | ----------- | -------------- | ------------------------------------------------------------------ |
| 1   | `CONFIG`    | **Yes**        | Title, copy, clock, store URLs, layout bands, intro demo, tunables |
| 2   | `ASSETS`    | Sometimes      | Embedded base64 images/sounds                                      |
| 3   | `ENGINE`    | No             | Frame/Layout, input, loop, audio, storage, RNG, Fx, confetti       |
| 4   | `AD GLUE`   | No             | MRAID readiness, visibility, store open, tracking                  |
| 5   | `SHELL`     | No             | States, HUD, overlay, intro, end screen, round clock               |
| 6   | `GAME`      | **Yes**        | `reset / update / render` + optional hooks                         |
| 7   | `BOOTSTRAP` | No             | Frame pipeline and wiring                                          |

## Design principles

- **One motor, many games.** The shell is shared code, not a starting point to
  be rewritten. It lives once in `packages/`: fix it there and every game — and
  the template — picks it up on the next build.
- **Self-contained**: no network calls, no external files. One HTML in, one out.
- **Standalone-runnable**: works inside a network iframe *and* when opened
  directly in a browser, so you can develop and QA fast.
- **Portrait-first, safe-area aware**: authored at `720×1280`; the HUD and CTA
  never sit under a notch, a camera cut-out or the home indicator.
- **Clear CTA**: an install button during play plus the end-screen CTA, both
  routed through the ad network's `open()` when present.
- **English code & docs**; prompts may be in any language.

See [CLAUDE.md](CLAUDE.md) for how to drive this repo with prompts.
