# CLAUDE.md

Guidance for AI assistants (and humans) creating playable ads in this repo.

## What this project is

A **game factory**. Open tasks live in [TODO.md](TODO.md) — read it before
proposing next steps. **Never edit TODO.md unless the user explicitly asks
for it**: no entry added, ticked, reworded or removed on your own, not even
when something lands — say what could change there and let them decide. One source per game, several outlets: the **playable ad**
(single-file HTML for ad networks) is the only one built today; the **web** target
(the newrare site and itch.io) and an **android** target are
planned in [docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md), which is the
plan of record — read it before proposing anything about builds, targets or
deployment.

Read [README.md](README.md) for the layout and [docs/ENGINE.md](docs/ENGINE.md)
for the motor itself.

## Three kinds of request — settle this before writing anything

What the prompt asks for decides which rules apply. They do not mix.

| the prompt asks for                                | what you make                                | rules                                                                                                               |
| -------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **a prototype** — "test this idea", "is this fun?" | ONE raw HTML file, `prototype/<slug>.html`   | almost none — no motor, no template, no manifest, no build. [Prototypes](#prototypes--a-raw-page-outside-the-motor) |
| **a game**                                         | `games/<slug>/`, four sources, built         | everything in this file                                                                                             |
| **a lab tool**                                     | `lab/<name>.html`, from `lab/_template.html` | a standalone page. [The lab](#the-lab)                                                                              |

A prototype is **not** a small game. It is a page that answers one question
about a mechanic, it is allowed to be ugly, and turning it into a game is a
separate request that comes later — only once you have said the idea is worth
it.

**When the request is a game, it is built on the motor.** Do not design a new
page structure — copy the template's three sources into `games/<slug>/` and
write only `CONFIG`, the theme tokens and the `Game` module. The intro, HUD,
overlay, CTA, juice and end screen already exist. When the request is a
prototype, none of that applies.

**The hard constraints below govern `games/` and `template/` only** — not
`prototype/`, not `lab/`, not `site/`. `site/` is a normal static website: it may
use several files, load its own images and be as large as a website is. It must
not, however, pull in a framework, a CDN script or a web font — same discipline,
different reason (see [The site](#the-site)). `prototype/` and `lab/` are
development pages and answer only to the short rules in their own sections.

## Hard constraints — never break these

1. **One self-contained HTML file per game.** All JS and CSS are inlined in the
   `index.html`, which is now **generated** — see [The build](#the-build). No external `<script src>`, `<link href>`, `fetch`, `import`,
   web fonts, or CDN links. The file must work with `file://` and inside a
   sandboxed ad iframe.

1. **Under 5 MB.** Target < 2 MB when possible. Verify with
   `node tools/build/check-size.mjs`. Prefer canvas/CSS drawing and WebAudio synth
   over embedded binaries. Embed assets only as base64 data URIs
   (see [docs/ASSETS.md](docs/ASSETS.md)).

1. **Vanilla only.** No frameworks, no TypeScript, no build step. Plain ES5-ish
   JS that runs in mobile WebViews (`var`, `function`, no arrow functions, no
   template literals). The tooling around the games (`tools/`) is modern Node ESM
   and may do as it likes; the games themselves never gain a build step.

1. **English** for all code, comments, identifiers, and docs. Prompts may be in
   any language.

1. **Every string is written in normal case, and CAPITALS are a look the motor
   applies.** A source — `game.js`, `manifest.json`, `page.html`, the web
   shell's own `STRINGS` — holds `"Best score"`, `"Time's up!"`, `"Chaîne x"`:
   lowercase, with a capital on the first letter and on a proper noun. Where a
   screen shouts, the motor's `upper()` is what shouts it, and **a capital
   carries no accent ON SCREEN** ("Déjà" reads DEJA). The source keeps every
   accent, on a capital too: `"Éclatées"`, `"À toi"`, `"Ça accélère"`, never
   `"Eclatées"`. Never type a word in capitals to get
   capitals on screen, and never `toUpperCase` — `upper` also leaves a unit
   glued to a number alone, so `"Chain x" + 3` stays CHAIN x3. See
   [docs/ENGINE.md](docs/ENGINE.md#upper--capitals-are-a-look-not-a-spelling).

1. **Keep the 7-section structure** (see
   [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)). Sections 3 (`ENGINE`),
   4 (`AD GLUE`), 5 (`SHELL`) and 7 (`BOOTSTRAP`) plus the motor stylesheet now
   live in `packages/` and are shared by construction — a game cannot fork them.
   Put new reusable helpers there; put game logic in section 6 of
   `games/<slug>/game.js`. Verify with `node tools/build/build.mjs --check`.

1. **Portrait only**, authored in the `720×1280` design space. Never read
   `window.innerWidth` in game code, never hard-code the top/bottom of the play
   area — use `view` and `Layout`.

1. **No text under its floor, and the floor depends on how the text is set.**
   Four sizes, in design px, chosen by eye on a phone in stratideck's own
   dress:

   | the text is                | bold | not bold |
   | -------------------------- | ---- | -------- |
   | in capitals (`upper()`)    | 18   | 20       |
   | in normal case (lowercase) | 20   | 22       |

   **Bold** is a weight of 600 or more, or one of the pack's single-weight
   display faces — Russo One, Bungee, Bebas Neue — which are bold by design
   whatever weight they are asked for. **Capitals** is a text the player reads
   in capitals, whether `upper()` or `text-transform` put them there; a figure
   (digits with their sign, `x`, `%` or `/`: `x10`, `0 / 20`) counts as
   capitals, a unit written in letters (`12h`, `km/h`, `+150 xp`) does not. So
   a HUD caption or a tab label may sit at 18 px; a status word in Russo One,
   a chip or a sheet's subtitle in the game's face wants 20; a paragraph in
   the system face at a regular weight (a lore, a note) wants 22. It holds on
   every screen of every game, the motor and the web shell included, in the
   DOM and on the canvas. The frame is scaled to the screen — a phone shows the
   720 px in about 390 — so 18 design px is already ~10 px under a thumb.

   A size relative to something else is floored, never left to fall:
   `font-size:max(20px, 3.6em)`, and under a transform the floor is divided by
   the scale (`max(calc(18px * var(--sk, 1) / var(--bz)), 10em)`, stratideck's
   badges); a
   line fitted to its room (`Fit.box`) is given its floor and wraps once it
   reaches it. **When a word no longer fits, the SCREEN adapts, never the
   type**: a tighter tracking, a narrower gap or padding, a smaller picture, a
   second line — and as the last resort the word goes where something beside
   it already says the same thing.
   The floor is measured at rest, at the element's own size: a card leaning
   away in a carousel, a piece in flight and a letter mid-animation are not
   held to it, nor are a dev-only readout (`?perf=1`) and a purely decorative
   glyph (a frame's runes). **The plate of a stratideck card is exempt by decision**: on the FACE of a
   mid card (the grade's name) and of a full one (the name and the rarity),
   each line is set at ONE size for every officer — the size the longest word
   of that line needs to fit its plate, per format and per language
   (LIEUTENANT, LEGENDARY; LIEUTENANT, PEU COMMUN in French): `plateFit` in
   `games/stratideck/game.js`, the SKIN's `--nfit-full`, `--tfit-full` and
   `--nfit-mid`. An object's name is fitted on its own card (`fitName`). The hard bottom of the table can be checked in the
   sources with

   ```bash
   grep -rnE "font-size: *([0-9]|1[0-7])(\.[0-9]+)?px|font: *[0-9]{3} ([0-9]|1[0-7])(\.[0-9]+)?px|font\(([0-9]|1[0-7])(\.[0-9]+)?, |\"(bold|[0-9]{3}) ([0-9]|1[0-7])px" packages/ template/ games/*/game.js games/*/skin.css games/*/page.html --exclude=game-template.html
   ```

   which prints the perf readout and nothing else; whether an 18 or a 20 is
   enough depends on the words and the face, which only the screen says —
   open it on a phone viewport.

## How to create a new game

1. Copy the template's three sources into `games/<slug>/`:
   ```bash
   mkdir -p games/<slug>
   cp template/page.html template/skin.css template/game.js games/<slug>/
   ```
   Then write `games/<slug>/manifest.json` and build with
   `node tools/build/build.mjs --game=<slug>`. **Never create or edit
   `games/<slug>/index.html` by hand** — it is the build output.
1. Edit **`CONFIG`** (section 1 of `game.js`): `title`, `tagline`, `gameSeconds`, store URLs,
   `bg`, `layout` bands, `intro.demo` (`tap | hold | drag | swipe | aim`),
   `intro.desk` (what a desk plays with — mouse actions and/or keys, which
   turn the demo's finger into a clicking cursor or pressed keys and fill the
   legend under it; see
   [docs/ENGINE.md](docs/ENGINE.md#on-a-desk-the-stage-clicks--and-the-copy-says-click)),
   `copy`, then your own tunables.
1. Write the intro to the house rules: **one sentence** in `tagline` (never two,
   and `intro.caption` stays `""`), its two or three key words wrapped in
   `<b class="w-…">` so they read in colour, and a demo stage that illustrates
   *this* game — keep the motor's shared finger (`assets/motor/svg/finger.svg`, already
   inlined in `.demo-hand`; never draw another hand — the web Help card swaps its picture for the shell's
   painted one, `CONFIG.shellArt.hand`, cut from `assets/image/master/game-object-hand.png`,
   and keeps the box and the SKIN's choreography) and re-dress the target /
   track / beam and the stage's `::before` / `::after` from the SKIN.
   `games/vipera` and `games/orbinity` are the reference.
1. Retheme in `games/<slug>/skin.css`, which is the `SKIN — <GAME>` block and
   nothing else: `:root` token overrides (`--bg`, `--accent`, `--cta-a/b`,
   `--danger`, `--gold`…) plus any game-specific rules. The motor stylesheet is
   `packages/shell/motor.css`: a change there reaches every game, which is the
   point — never copy a motor rule into a skin to tweak it.
1. Rewrite the **`Game`** module (section 6 of `games/<slug>/game.js`):
   - `reset()` — initialize a fresh round (position entities inside `Layout`).
   - `update(dt)` — advance the simulation; `dt` is seconds.
   - `render()` — draw the world with `ctx` in design coordinates, and wrap
     each ELEMENT of it — a brick, a card, the board, the player — in
     `if (Enter.begin(x, y)) { …; Enter.end(); }`, in the order it should land:
     that is the round's entrance, and what is drawn outside is the ground.
   - `onDown(p)` / `onMove(p)` / `onUp(p)` — optional pointer hooks, `p` is
     `{x,y}` in design coordinates.
   - `onTimeUp()` — optional; without it the clock ends the round.
   - `onResize()` — optional; rebuild cached canvases when `Layout` changes.
   - call `endRound({ title, variant, score, stars, rows })` when the run is
     over → plays the cinematic end screen. **At most four `rows`**: past that the
     column overflows the frame and the cascade drags. The end screen's
     character stands behind the column, big and at a third of its strength,
     painted under everything the screen writes (see
     [docs/ENGINE.md](docs/ENGINE.md)). `stars` is what picks the face — 3 →
     happy, 2 or 1 → neutral, 0 → sad.
1. Wire the feel through the shared layers: `HUD.setScore/punch/setLeft`,
   `Fx.burst/ring/shake/flash/freeze`, `Overlay.vignette` for the glow,
   `ScreenFx` for every full-screen effect (a hit, danger, a freeze, a bonus,
   a boost — never a tint, an edge or a frame painted on the canvas),
   `Sound.clip` — and put every word in ONE of three places:
   - **`Pop.show` / `Pop.text` — what the player just DID**, in the scene: a
     hit, a score, a combo, a power fired, a mistake as it happens (`alert`),
     and the state that action left behind ("Shield down", "Wounded");
   - **`Notify.say` — what HAPPENED to them**: an event they did not make (a
     wave, a boss, the lava surging, the camp's day), an action REFUSED that
     they tried anyway ("Out of reach", "Follow suit"), and anything said
     outside a round; **`Notify.learn(id)`** names a MECHANIC the first
     time a player meets it, once ever — by its guide page's title, "New:
     <title>", so it writes no word of its own — and a **record beaten** is
     the motor's own (`Record`, nothing to write);
   - **the guide (`Game.guide`) — every RULE**, explained. A lesson is never
     a line on screen during play and never a card on the way into a round.
     Never paint a status line on the canvas and never build a message node of
     your own.
1. Publish the rules as **`Game.guide`** — chapters of pages, one page per
   rule, biome, object or special case, each with the level that first deals
   it (`lv`, locked until then). The Help card ends on the book's line, *Tap {book} for
   more help*, which opens it; a `Notify.learn(id)` opens page `id` from the "!" log; and a game
   whose table explains itself on a tap opens the page of what was tapped
   (`__GUIDE__.open(id)`). See [The guide](#the-guide) below.
1. Give every event a sound **picked from `assets/audio/sfx/`**, trimmed and embedded
   in `ASSETS.sounds` (see [docs/ASSETS.md](docs/ASSETS.md)). Every file there is
   named `<category>-<descriptor>-<NN>` — browse it by ear at `make events` →
   `/library`, or `node tools/lab/index-sfx.mjs --list metal heavy` — and the
   comment above the clip names the file it was cut from (`// hit: gem-pickup-01`),
   which is the only record `make events` has of it. Never invent a synth
   voice for a game: `Sound.beep/arp` is only the fallback for an event with no
   clip. The end screen, the menu and every view are NOT a game's to sound:
   they play the house kit (`Sound.ui`), which the builder injects — never
   embed a `uiScore`-style key. An event a gameplay role of the kit already
   says (a pickup, a crash, a move…) can be mapped to one of its variants from
   the manifest (`"sfx": { "gem": "pickup/glass" }`) instead of embedding a
   clip.
1. **Never create the app icon, and never create the painted artwork.** Both are
   added later by the user: the icon (`assets/image/icon/<slug>.png` and its `thumb/`
   cut) and the six pieces of `assets/image/master/<slug>-*.png` (see
   [The painted artwork](#the-painted-artwork)). Leave `ASSETS.images` without a
   `logo` key and keep `CONFIG.intro.logo` at `null` — the intro hides
   `#app-icon`, and once a `-title.png` exists the drawn logotype replaces both
   the icon and the CSS title anyway. Never generate, draw or embed a
   placeholder for any of it.
1. Update `#intro-title` / `#intro-tagline` in `page.html` to match `CONFIG`, then
   describe the game **once**, in `games/<slug>/manifest.json`: `title`,
   `version`, `order`, `draft`, `targets`, `theme`, `copy.fr` / `copy.en` (one
   tagline, three tags and a `genre` each — the kind of game in the words people
   search for, `"snake game"` / `"jeu de snake"`, lowercase and masculine in
   French, which leads the title of its page on the site) and `description` (the long English write-up).
   Translate the game in the same file: `web.copy.fr.strings`, one entry per
   English string it writes — `node tools/lab/scan-text.mjs <slug>` lists what is
   missing and `make text` is the desk to fill it in.
   `version` is what the studio signature prints on the title screen — the mark,
   `NEWRARE` and `v<version>` in the bottom-left corner, injected as
   `CONFIG.brand` by the builder and drawn by the shell, so a game writes the
   number and nothing else (see [docs/ENGINE.md](docs/ENGINE.md)). Run
   `node tools/build/gen-catalogues.mjs` to regenerate `site/games.js` and the
   `GAMES` block of the root `index.html` — never edit those two by hand. A game
   with no `assets/image/icon/thumb/<slug>.png` is skipped by the site build.
1. Run `node tools/update.mjs`, which builds, checks and says what is left, then
   open `games/<slug>/index.html` in a browser to test.

The full recipe with prompt patterns is in
[docs/CREATING_A_GAME.md](docs/CREATING_A_GAME.md).

## The build

**After changing anything, run `node tools/update.mjs`** — or `make check`,
which runs `mdformat` first. One command: it rebuilds every artifact and both
catalogues, runs the three checks, and then prints what is left to do — the itch push, the screenshots, the page copy to
paste — worked out from what actually changed in git rather than from a
checklist to remember. Everything below this line is what that command runs;
reach for an individual command when the update tells you which one failed, not
as a habit.

It never pushes anywhere, never reshoots an image and never commits: those are
decisions, and it prints them instead of taking them. **`make push` is the one
that acts** — it gates, refuses a dirty tree, `git push`es, then publishes the
13 to itch; Vercel redeploys the site off the same push. There is no CI: GitHub
Actions never ran on this repo and its workflows were deleted (see
[docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md), *CI*), so nothing checks
a commit but the person making it.

**Bump the game's `version` when you change the game.** `manifest.json` carries
a semver `version`, and the title screen signs itself with it — the newrare
mark, `NEWRARE` and `v<version>` in the bottom-left corner, injected as
`CONFIG.brand` (see [docs/ENGINE.md](docs/ENGINE.md)). It is the one number
that says which build a player — or a bug report, or an itch page — is looking
at, so **touching a game's sources means moving its version in the same
change**: patch for a fix or a tuning pass, minor for a new mechanic, mode or
level set, major for a game the player would not recognise. A game that also
ships on Play moves `android.versionName` and `versionCode` with it. Nothing
checks this: `tools/update.mjs` cannot tell a rebuild from a new build, so it
is on the person making the change.

`games/<slug>/index.html` is a **build output**, not a source. The motor lives
once in `packages/`, and each game owns four files:

| file            | what it is                                                       |
| --------------- | ---------------------------------------------------------------- |
| `page.html`     | head + markup, with `{{MOTOR_CSS}}` `{{SKIN_CSS}}` `{{SCRIPT}}`  |
| `skin.css`      | the `SKIN — <GAME>` block, nothing else                          |
| `game.js`       | sections 1 (`CONFIG`), 2 (`ASSETS`) and 6 (`GAME`)               |
| `manifest.json` | title, version, tagline, targets, theme, itch and android config |

```bash
node tools/build/build.mjs                     # every game + the template
node tools/build/build.mjs --game=vipera
node tools/build/build.mjs --check             # assert the artifacts match the sources
node tools/build/build.mjs --target=web        # → dist/web/, never committed
node tools/build/build.mjs --target=web --dest=itch   # → dist/itch/<slug>/
node tools/build/build.mjs --target=web --dest=gamepix --game=foldiers   # → dist/gamepix/<slug>/
node tools/build/build.mjs --target=android --game=radiam   # → dist/android/<slug>/
```

**`make android GAME=<slug>` is the Play bundle**, and it is the web build in a
Capacitor WebView: same menu, same options, same FR/EN switch, with
`packages/platform/capacitor.js` in section 4 instead of `web.js` — the back
button and the app going to the background are all it adds.
`tools/publish/gen-native.mjs` turns the manifest into `native/<slug>/`, which
is a build output like `dist/` and is never edited by hand; Gradle then writes
the `.aab`, signed with the studio's one keystore and this game's own key alias
— named in `~/.newrare/signing.properties`, outside the repo, because
`native/<slug>/` is regenerated; without that file the bundle is unsigned and
says so. The release is shrunk by R8 on minSdk 24 (Play's floor for its automatic protection), so the bundle carries its own mapping file and Play reads crash reports through it; the version pair, the SDK levels and the minify switch are re-applied on every generation, never patched once.
A game gets there by listing `android` in its `targets` and setting
`android.appId` / `versionName` / `versionCode`. See
[docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md), *android*.

**`make gamepix GAME=<slug>` is the GamePix upload**: the web build as one
self-contained document, with `packages/platform/gamepix.js` in section 4
instead of `web.js`, zipped as `dist/gamepix/<slug>.zip` (`index.html` at its
top level). The portal refuses a game without its SDK, so this destination —
and no other — puts one external `<script>` in the `<head>`, in front of the
game (`gamepixHead` in `tools/build/build.mjs`), with the manual lifecycle. The
adapter says `loading` / `loaded` / `gameStart` to it, freezes the loop, the
bed and the audio context on the Player's `pause` and gives them back on
`resume`, takes the language from `GamePix.lang()` (the player's own switch
still wins) and asks for ONE interstitial at the start of a round that follows
a finished one, two minutes apart at least — never inside a round, never over
the end screen, never before the first round. It says one `happyMoment`
(a star or more) or `sadMoment` (none) as each round's end screen opens, and
the portal builds (gamepix, poki) ship the playable's store URLs emptied
(`portalNoStoreUrl`), since the portal's review reads the code. The rewarded offers stay off
(`CONFIG.ads = false`): `Meta.ad` is still a placeholder, and `Ad.rewarded` is
there for the day it is not. Outside the Player the SDK simulates it, so the
build is tested over http: `?gpx_inspector=1` shows its state and
`?gpx_ad=success|nofill|error` picks what an ad answers. A change to the game
is a new upload and a new review there.

A game's `manifest.json` lists the `targets` it is meant for; a build for a
target it does not list is skipped and reported.

**There is no separate game server.** To iterate on a game, run the site loop —
`node tools/lab/serve-site.mjs` rebuilds in ~0.3 s and reloads on save (see
[The site](#the-site)). What you play is the web build the site ships.

`packages/webshell/` is the layer the **web** target adds, and section 4 is
the one region chosen by the target rather than shared: `packages/platform/web.js`
replaces `packages/platform/mraid.js`, so there is no MRAID and no store link,
and `CONFIG.layout.ctaHeight` is zeroed before the first layout — the CTA bar's
band goes back to `Layout`.

On top of that the webshell replaces the playable's intro with **the menu of a
finished game**, and it is one shape for all thirteen — the files of
`packages/webshell/` are the template, so a game gets it by listing `web` in its
`targets` and nothing else.

**Everything that front end puts on screen is one of two things, and there are
exactly two** — `packages/webshell/view.js` is the system and
[docs/VIEWS.md](docs/VIEWS.md) is the plan of record. A **view** is a place the
player goes: title, map, sticker, shop, ranking, score. They stack — but over a
village there is ONE room at a time: a view opened from another replaces it,
so the stack is the village and one room — and the view
system — not the screen — owns the mounting, the z-order, the bed and the wallet
band. A **card** is something that happens over wherever they are: options,
help, leaving a round, a daily reward, an ad, a prize. It never replaces the
screen under it and it is dismissed rather than navigated. ESCAPE walks that one
stack top down, and `make test` is what holds the contract
(`tools/test/views.mjs`, in a real build).

**Every view that is a room of the place stands in ONE frame, the SHEET** —
the collection, the shop, the ranking and the barracks' four
(`View.sheet`, packages/webshell/view.js). The hub's own ground under one
veil, a sheet risen out of the bottom edge under the band, its title and one
line under it, the body — the one region that scrolls — and a bar at the foot
carrying the view's pages as tabs, then the map, help and options after a filet — the way home is the band's house chip, top left, which stays up over a sheet (a game with no band, or no map, keeps the house in the bar's slot instead). A view
with one page has no tabs. A view writes its body and names its pages; the
ground, the veil, the header, the bar and the entrance are the sheet's, so a
new room is never a new screen structure. **Pulled down, a sheet goes** — by
finger or by mouse, from the header or from a body scrolled to its top, and it
is home — every room put away at once, the same place ESCAPE reaches; a control that drags on its own opts
out with `data-nopull`. Chosen in `lab/view-frame.html`; see
[docs/VIEWS.md](docs/VIEWS.md).

**There is no back arrow in it.** A back arrow answers "where did I come from",
and the player does not care — they care where they are going. The **wallet band
IS the navigation**: one line, `DEV · ⌂ · ⚡ · more · 1 240 · 3/20 · 12/90 · !`,
each chip the door to the screen it is the number of — home, the ranking, the
shop, the collection, the map (DEV on a local machine only, `more` only on a
game that declares `web.meta.more`). **The "!" at the end counts nothing**: it
is hidden until the first notice of the session, wears the unseen dot while
something new has been said, and opens a card with the last ten notices, the
newest on top — a notice lives 2.2 s, and a player who looked away is owed a
way to read it again. **The dot is only ever about news**: a notice said in a
round (an event, a refusal) lights it until that round is over, a refusal or a
confirmation said on a view until that view is left, and only a new page of
the guide (`Notify.learn`) and what the player was given outside a round stay
unread until the card is opened; a passed notice stays in the list.
**The band counts no ticket**: the collection's chip holds
the album's count and nothing else, and the tickets, the super tickets and the
boosts are counted in the header of the two sheets they are bought and spent on
— four pills under the shop's title, two under the album's. A ticket or a super
ticket earned or bought still FLIES into the collection's chip and writes its
`+N` there. The count lives in the band and not in the album's title, which
names the room like every sheet's. The row never changes shape and a chip standing on its own screen goes
inert rather than missing, so a number is never one to find again — the house
included: it is always first in the row, inert on the village it is the door
to, and the way home over every sheet, whose own bar carries the map bottom
right; the row
runs edge to edge, the house against the left gutter (behind the DEV pill on
a local machine), and the level chip's xp
bar fills all the room the counts leave free. A
view's header carries no button. **A card's way out is the cross on its
top-right corner, and that corner is reserved for it on every card** — no
count, no tag, no decor piece stands there (a count is on the top-left one).
The cross, the veil around the card and ESCAPE put it away; a tap on the card
itself does not, so a thumb scrolling a page or missing a switch closes
nothing. A card whose tap is an ACTION ("Tap a box", "Tap to collect") carries
that line instead of the cross, and there a tap anywhere does what the line
says; a card with no plate (the codex's card, an officer's file, the album's
viewer) wears the cross in the frame's own top-right corner. No card writes
"tap to close" (`packages/shell/motor.css`, CARD; `way` in
`packages/webshell/view.js`). The one branch: a game with no `web.meta` has no band, so
its views keep a home button — there is always exactly one way home, never two.
**The bottom edge belongs to the ROUND**, which is the one surface with
nothing else on it: ONE foot bar, the same in every game — the level's stars
and the "!" on the left, MENU / GUIDE / HELP / OPTIONS on the right
(`packages/webshell/view.css`, THE FOOT BAR).

What a view brings:

- **the game's own backdrop** — the painted scene the motor already put on the
  intro (`CONFIG.art.backgroundPhone`, see
  [The painted artwork](#the-painted-artwork)). The menu keeps the picture and
  drops the motor's generic scrim for its own, which is cut for this layout — a
  band under the title, a band down the right edge where the entries are. A game
  with no artwork falls back to a picture it embeds itself (`ASSETS.images.bg`)
  and then to the gradient its SKIN paints the game view with, read off the page
  and re-anchored to the 720×1280 frame. Nothing of the world is drawn — no
  entity, no `Game.reset()` — so a menu cannot break on what a game does
  outside a round.
- **the empty bands are the same scene, wide** — on a window wider than the
  portrait frame, `packages/frame-web/frame.css` paints
  `CONFIG.art.backgroundDesk` across the whole page, so a desktop shows one
  picture with a phone standing in the middle of it. Web target only: a playable
  runs in a fixed portrait iframe and has no band to fill.
- **the game's own music, in full** — `web.music` names a track of
  `assets/audio/music/embed/` and the web build ships the whole of it as a
  cached file, in place of the short cut `ASSETS.sounds.music` embeds for a
  playable. Same track, different amount of it: a playable downloads its bytes
  before it can show anything, and has neither the biomes nor the menus that a
  three-minute bed is cut into sections for.
- **the game's own type** — `web.font` in the manifest names one family of
  `assets/motor/font/` (six, all OFL), which the builder embeds in front of the SKIN
  with two tokens: `--web-font` and `--web-fw`, the weight to ask for (a
  single-weight face stays at 400 instead of being smeared into a fake bold).
  Embedded, never fetched, and playables ship no font at all. **A face that
  reads small is drawn bigger at the source**: `adjust` in
  `assets/motor/font/fonts.json` is the face's `size-adjust`, and Bebas Neue
  carries 120 — its caps are 0.39 em wide where the five others stand between
  0.61 and 0.82, so at the floor it was unreadable on a phone. No `font-size`
  moves for it, in the shell or in a SKIN.
- **the display sizes are measured, not re-tuned** — the intro title, the end
  title and the end score are `nowrap` and scaled down until they fit the
  frame. The motor's px were eyeballed against the system stack, and a face
  changes every width (Orbitron's digits +24%, Bebas Neue −40%): "OUT OF
  PULSES!" is 914px of a 624px band at 96px in Orbitron. The fit iterates
  because `letter-spacing` is a fixed px value, so width does not scale with
  size. Nothing to hand-tune per game, per language or per face.
- **the title, breathing** — the SKIN's own `#intro-title`, wrapped in a node
  the webshell animates, so a title look that carries its own `transform` (see
  `lab/game-title.html`) is untouched.
- **the menu bottom-right**, one entry per line, flush against the right edge:
  **PLAY / LEADERBOARD / OPTIONS / HELP**. PLAY *is* the motor's `#btn-start`,
  restyled — which is what keeps `startGame`, the SPACE key and the audio
  unlock gesture exactly as they were. LEADERBOARD opens the **ranking view**
  — two tabs until an online board exists (a third, MODES, for a game that
  publishes `Game.records()`): RECORDS, one screen with no scroll
  (the summed best score of every level under the trophy, the player level,
  the tower's height on a game with a tower, then stars, stickers, puzzle
  pieces and levels cleared in one row — the climb's figures opening LEVELS
  on a tap, the album's opening the album on its own page) and LEVELS (level 0, the thirty in their bands, the endless star),
  both ending on the line that says online rankings come in a future update;
  the other two open **cards**, and the title screen is the one surface that
  lists them as entries because a front door lists what is behind it.
  **A game with a VILLAGE shows none of it**: the hub already draws every door
  as a building, so the title screen is a SPLASH — the logotype on the game's
  own scene, the studio signature in the corner, two seconds of it, and then
  the village opens itself. The entries are still BUILT and simply hidden:
  `#btn-start` is the node every binding of this shell rides on, and the
  village is what it opens (`packages/webshell/menu.js`, `splash`).
- **a game with several modes gets one more entry per mode**, under PLAY, from
  `web.modes` in its manifest — an ordered list of keys whose **first is the
  default**. The shell writes the chosen key to `CONFIG.mode` and starts the
  round the usual way; the game reads it when it resets, and the menu re-arms
  the default on every return, so no path can launch a mode nobody picked. The
  label comes from `web.copy` under `mode<Key>` (`modeClassic`), the key in
  caps otherwise. The motor knows nothing about modes, and a game that declares
  none never sees the field. `radiam` declares `web.modes: ["eclipse"]`, a
  one-entry list that arms `CONFIG.mode` and adds nothing to the menu — its
  timed dial is still in the build, reached with `?mode=` for a bench, but the
  map is what the player gets. An extra entry starts a *free* round, so the
  shell clears `CONFIG.level` and the base tuning before it does. **On a
  village a mode is a HOUSE**: `"role": "mode", "mode": "<key>"` arms that key
  and starts the round (`__MENU__.startMode`), and its word is the entry's
  `mode<Key>`. `gelatile` is the one game with two: `["levels", "classic", "fast"]`, a no-power endless board and a race to 2048, floating in the
  village's bathtub. A game whose modes keep records publishes them as
  **`Game.records()`** → `[{ key, title, label, value, figure, sub }]`, which
  gives the ranking view a third tab, MODES, one card a mode; `Game.wipe()`
  is what OPTIONS' erase row calls for what the game keeps itself.
- **a bed over all of it** — the same track the round plays, as its own quiet,
  slower section of the file: `CONFIG.music.menu` in the game, `Music.play` in
  the motor. It starts on the first gesture (nothing may play before one) and
  crossfades into the round's bed on PLAY. A game that names no `menu` section
  keeps silent menus.
- **OPTIONS and HELP are cards, and they open from anywhere** — the title menu
  where there is one, the village's own houses where there is a hub, the bar
  at the foot of every view's sheet (below), and the right end of a round's
  **foot bar** (`#web-ctls`). The OPTIONS card ends on the **studio signature** — the mark,
  `NEWRARE` and `v<version>`, the same block the motor pins to the corner of
  the title screen out of `CONFIG.brand`. A version number is what a player is
  asked for when a build misbehaves, and a title screen two seconds long is not
  where it can be read. A player standing on the map who wants the music off should not
  have to walk back to the screen they came from, and the rules of the game
  should not live in a panel of that screen either. Two surfaces show no corner:
  the title screen, whose menu lists them, and the score screen, whose own way
  on is the offer and whose corner is where the character lands.
- **OPTIONS is real** — music, sound effects and score callouts are switches the
  motor now carries (`Sound.setMuted`, `Music.setMuted`, `Pop.setEnabled`), the
  language is FR/EN live, and **all the game's data can be erased in one row** —
  the best score, the climb and the meta layer's wallet, collection and daily
  road together (it asks twice, and not from a round). All of it persisted
  through `Store`.
- **the round gets two more controls in front of that pair**: the way out,
  then the GUIDE (the book, which opens the guide on its contents). The way out is
  the difference between a playable, where the round *is* the ad, and a game the
  player owns, and its pictogram is the MENU (three lines): it opens the leave
  card, which answers with **resume** first, then where to go — **play again** (the same level, the
  endless run included, or a free round), **home** (the village, the title
  screen on a game without one) and **the map** (a levelled game only), one
  exit per line, the card's cross resuming the round as well
  (`openLeave`, `packages/webshell/menu.js`). Not in the top band:
  the HUD is the game's, all of it, and the thirteen fill it differently —
  so the round's controls are the foot bar's (`--hud-h` and `--cta-h` are
  untouched; a game's instruments stop at `Layout.foot`). Any card over a round **pauses it** (the clock is
  `Loop`'s, so freezing the loop freezes the world, the timer and the game's
  update at once, and a tab coming back cannot un-pause it). The pause is the
  CARD's, not its caller's — `Modal.open` takes it and gives it back, counted,
  for every card of the shell, a reward, a sticker or an officer's file as much
  as the options (`packages/webshell/view.js`, section 1b) — and the outro is
  held too, since its slow motion is still the game turning behind the scrim:
  the same options
  rows, or the one question that throws a run away — leaving or replaying from
  it does not call `endRound`, so an abandoned round writes no score. ESCAPE is that pause on a
  keyboard.
- the how-to-play demo moves into the Help card (the motor's own node, moved
  not copied, so a SKIN's dressing follows it — and handed back while the card
  is still in the document, or `getElementById` loses it), and the end screen is
  rewired to
  **PLAY AGAIN** / **MENU** — icons and a level's own title once the game
  declares `web.levels`, which all thirteen do (next bullet).
- **a game that declares `web.levels` gets the LEVEL MAP instead**, and PLAY is
  what opens it: thirty levels on a forking road, the stars each was cleared
  with, one objective per level lerped out of the ranges the manifest names.
  `packages/webshell/levels.{js,css}` is the screen, `prog:<slug>` is the save,
  and the end screen becomes the level's: the title reads **SCORES** or, on a
  missed objective, **GAME OVER** in red, and the buttons become icons —
  **home** (the village), **the map**, **the level again** and **the way on**;
  the map lands on the village and opens over it, and **the map always arrives
  on the last level played** (`save.lp` in `prog:<slug>`, written by `play`).
  The round decides which of the map and the replay shines (three stars lights
  the map, no star lights the replay, one or two leaves both plain; home is
  never lit); **NEXT is never dressed**, because a
  third contender in that argument makes all three quieter. It is
  `last.level + 1` and nothing cleverer — the map is where a fork is chosen —
  and it is HIDDEN where there is no way on: a free round, a round that missed
  its objective, or the last level. The third button is the shell's own node
  and not the motor's: a playable has no next level and the motor must not
  learn what one is.
  At 90/90
  every road turns gold, a star above level 30 starts an endless run, and the
  title screen takes a golden veil. **The endless run has a rule of its own
  in each game** — everything unlocked, something drawn at random, no clock,
  over at the first mistake (chainring is the pattern): the shell writes
  `CONFIG.endlessRun` (true in that run and only then), the game branches on
  it, and one sentence of its manifest, `web.levels.endless.<lang>`, says the
  rule on the star's card ([docs/LEVELS.md](docs/LEVELS.md), *Ninety of
  ninety*, lists the nineteen). **Under level 1 there is an optional level
  0**, dashed and joined by a dotted spur: it starts no round and earns no
  star — it opens the shell's own Help panel over the map (the menu hands it
  over on mount, so there is one help screen and not two). A board that has
  never been played opens on it; everything else is unchanged, level 1 included.
  All thirteen games declare a `web.levels` block today. The
  motor's only share of it is `onResult(fn)`, a filter over a round's result,
  `Loop.rate(k)`, `onOutro(fn)` — the beat between the round and the end
  screen, with the loop still turning for it, which is what a slow motion needs
  and an end screen cannot give — and `onReveal(fn)`, which holds the end
  screen's way out until a layer has handed over what it still owes. The stars become the level's without a line
  changing in any `game.js`. **The round wears its three stars live**, in a pill at
  the **left end of the foot bar** (never *in* the HUD, whose top band is the
  game's), and **a tap on it opens the OBJECTIVES card** — what each of the
  three stars asks for, the met ones lit (`Game.levelRules(n)` words them for
  a game whose stars are not score bands). **The pill carries the round's
  "!"** just to its right — the band's notification log, which is down over a
  round; its card pauses the round like every card over one. The right end of
  the bar is MENU (the leave card), GUIDE (the book: the guide's contents,
  `__GUIDE__.open()`), HELP and OPTIONS. **The bar is ONE shape in every game
  and nothing moves it**: 62 px tall at rest on the 26 px margin, no SKIN
  escape — and, like the band and a sheet's bar, scaled up uniformly by the
  shell to the width its row leaves, up to ×1.4 (`packages/webshell/view.js`,
  section 5b), `footHeight` following it. It
  takes no band out of `Layout` — a game draws THROUGH it — and anchors no
  instrument and no word in it: **`Layout.foot`** is the line an instrument
  stops at (the bar's top plus a breath, `CONFIG.layout.footHeight` written by
  the web and android platforms; `Layout.bottom` on a playable).
  `games/echomaze`'s cannon, `games/blight`'s launcher and
  `games/holepocalypse`'s queue stand on it; `games/slipdeck` and
  `games/bridgessa` stop their table on `Layout.foot` too, and
  `games/arcider` moved its shield rail and speedometer to the right flank.
  **The third star ends the
  round**: slow motion down to 12 %
  over 0.3 s and a 0.2 s hold — every ending is half a second, whatever it
  scored — then the end screen, because a player who has maxed a level
  should not have to die to be told so. **Every other ending gets its own outro
  too**, on the same hook: one or two stars ease the world down and say nothing,
  a missed objective turns the frame red and burns fire up from the bottom edge
  before the screen that reads GAME OVER. A game refines that with three optional
  hooks — `Game.levelProgress()` (what the objective is measured against; the
  HUD score otherwise), `Game.levelStars(stars, value)` (a CAP over what those
  bands pay, never a promotion: `games/arcider` is a race, so the third star
  is the chequered flag taken in first place and a run that never reached it
  is worth one) and `Game.levelWon()` (how it ends its own round, so the end
  screen keeps its stat rows). `Game.levelMaxed()` answering true turns the
  third star into a beat instead of an ending — the shine without the slow
  motion, the game's own callout, and the round runs to its own end, for a
  game whose score is the point (`games/pawko`, where a broken combination is
  what is chased). `Game.levelFaults()` is the game's count of MISTAKES, and
  `web.levels.faults` how many the third star forgives — past it the round is
  held to two stars, struck live on the pill (`games/chainring`: the misses;
  `web.levels.stars` moves the three bands per game). `Game.levelTally()` goes further for a round won on objectives rather than a
  quantity: it IS the star count, 0 to 3, and replaces the bands
  (`games/stratideck`: the flag, no wound, a prisoner) — or null, on a level that
  keeps the bands. `Game.levelGoal(n)` changes the objective itself from level
  to level, `{ goal, text }` (`games/grudgeon`: yokai, gold, the way out, the
  master). See [docs/LEVELS.md](docs/LEVELS.md).
- **a game that declares `web.meta` gets the META LAYER on top of that** — a
  wallet, a collection and a reason to open the game tomorrow. It is what the
  map sends a cleared level's score to, AT THE PLAYER'S OWN LEVEL:
  **14 800 pts → 14 coins, × the level** — a sum the end screen writes out in
  three beats (`+14 × Lv 3 = +42`) rather than a total, because the level is
  the one term the player owns; xp stays on the flat rate. It is written as
  its own gold line under a score that STAYS on the screen and paid by a cascade
  of coins that empties THAT line into a wallet pinned in the corner — which
  writes the figure a third time when the last coin lands — plus the score on
  the FLAT rate in xp, which is the player's own level and the bar the map's
  header carries. `packages/webshell/meta.js` is the
  state, `album.js` the collection + the gumball machine + the shop, `daily.js`
  the **daily road**, which is a LINE OF THE MENU between the map and the
  collection and not a banner over the title — and a BUILDING on the hub where
  the game has a village, which is every game that has one: the door then
  opens the STRIP ITSELF as a card over the hub (`DL.openRoad()`), and the tap
  on a day inside it is the tap the road has always answered. It has no
  ends: today sits in the
  SECOND column, the days still to come run past the seventh and into the week
  after, and the frame cuts it on both sides — a day passing SLIDES it by one
  pitch. The second column and not the first because the node to its left keeps
  **what the last claim paid** — the sticker, the coins, the xp — greyed, beside
  the box about to be opened. The rail is solid and gold behind, dotted in
  front, the days stand ON it. **The road is the calendar and only counts up** —
  day 7 is followed by day 8, not by day 1 — and **a day nobody opened stays on
  it behind them, greyed and struck through**, still showing what it would have
  paid; the run no longer resets. **Every day ahead wears its own reward, not a
  question mark**: the week is a LADDER (xp, coins, ticket, xp, coins, a gift,
  then a STARRED gift that pays ×5 on all three boxes), the kind is promised and
  only the amount is kept back, and the painted box means a gift day and nothing
  else. The three small days open the prize card straight onto their reward —
  a choice between three identical things is not a choice. **Every day answers a
  tap**: today's pays, a day ahead opens a NEXT GIFT card (what it will hand
  over, at full size under a padlock, named, `×5` on a starred one, and how far
  away it is), a day behind opens ALREADY COLLECTED — the reward greyed and its
  figure, no sentence — or MISSED. Only today's is in
  the tab order. A reward card is **dismissed by tapping it anywhere** — never
  the ad, because a tap must not stand in for that choice, and never the
  three boxes, where a tap beside them has the game OPEN one at random
  instead (a tap on a box opens that box). **Collecting flies the reward into the chip that holds it** — coins,
  the level bar, or the album's door for a ticket or a sticker — and the chip
  counts up on the landing, because a number that changed behind a blurred
  card changed nothing the player saw. **It carries no words at
  all** — a heading there would read as a third menu entry; what it is and which
  day of the run it is are the eyebrow of the card the tap opens. THE GIFT
  PLAYS WHERE A WALLET IS ON SCREEN, because coins flying into a band that is
  not there land nowhere: on a village that is the hub the player is already
  standing on — the road card steps aside and the boxes take its place, and the
  map is never involved — and on a game with no hub the tap does what PLAY does
  and opens the LEVEL MAP under it. On `localhost` the wallet band carries a
  DEV pill first in the row, in front of the house — the one DEV pill the front end draws —
  and it is the door to the **DEV view** (`packages/webshell/dev.js`): every
  card and action the layers register with `W.Dev.entry`, one tap each, and
  the game's clock (`W.Dev.now()`) moved by hand — ADVANCE passes x hours with
  the player in the game, RECONNECT has them come back x hours later through a
  reload. The day of the road is read off that clock. `meta:<slug>` is the save, kept
  apart from `prog:<slug>` because the two are written on different screens —
  OPTIONS erases both in one row.
  **Twenty stickers a game**, counted `x/20`, **a tile's border its rarity**, an
  unowned one drawn as its own white silhouette — with a padlock in its corner
  when it is a milestone, which no draw can roll — titled `???`, and told in the
  IMPERATIVE what to do to earn it (a sticker owned says what was done; a
  sticker's NAME is never translated — it is a proper noun) — **twelve of them earned off
  the map** (a band passed, a band passed clean, the board, ninety of ninety →
  the shiny one) and the rest out of the machine, **one to five tickets a
  pull** — more tickets in one pull, better odds, shown as four bars that move
  with the bet before a ball does, and **the legendary row is a dial rather than
  a weight: one ticket is 1%, five tickets are 5%, exactly**, which also means a
  game must leave one legendary OUT of `awards` or the machine can never roll
  one — with doubles sold back in the shop for coins that buy the next ticket.
  **A sixth pill on that row is the SUPER TICKET**: fifteen ordinary tickets'
  worth of coins for one pull, and **four numbers that never move — legendary
  30%, epic 25%, rare 20%, common the rest**. Its tiers are PINNED where the
  five bets beside it share out a pool, and that is what it is sold on: the
  ordinary odds drift with the board (the same five tickets read 47/33/16/5 on
  a fresh one and 33/52/10/5 once the map has paid its milestones in), and a
  premium pull that drifts is not a promise. An empty tier hands its share
  back so the four still add to one. It branches inside the same `chances()`,
  the one function the readout and the roll both go through. It is its own
  currency (`save.st`) and, like the ordinary ticket, it has **no figure in
  the wallet band**: it is counted in the header of the shop and of the
  album, the two sheets it is bought and spent on, and a super ticket won or
  bought flies into the collection's chip like a ticket does.
  **The album's second tab is the GALLERY**, what the coins are for once the
  machine has nothing left to give: the game's own paintings — its scenes, the
  village's ground, the desk's scene and the character in its three moods on
  its scene — cut into generated puzzle pieces bought one at a time, at a
  price that follows the climb (half price behind the board, up to eight times
  ahead of it), and the perfect 90/90 hands over whatever is left. No art is
  made for it (docs/META.md, section 3b; `sim-economy.mjs --gallery`).
  **Every game of the meta layer gets a third tab, the TOWER**, the
  one thing of this layer with no end (`packages/webshell/tower.js`). The art
  is the declaration: a game has the tower once
  `assets/image/tower/<slug>/tower.json` is published, which all of them are,
  and its manifest writes nothing — `"tower": false` under `web.meta` leaves a
  game out, an object retunes it (`giftShare`). A brick is also one of the
  outcomes of every random gift, about one in seven: a forge the player loads with coins and
  tickets and then starts, which throws out ONE brick — rough, cut or
  polished, likelier good the more it was fed, a gauge whose needle never
  holds still being all the player is told — and a tower stacked BY HAND on a plinth,
  a brick held by its centre keeping its angle and one held by a corner
  hanging from it. A fallen brick goes back to the basket, nothing glues the
  tower, the height counts once it holds still and the record is kept. The
  door to the room is then worded *Collection*. Its art (sixteen bricks, a
  plinth, a forge, a side-view background) is tried in `lab/forge-tower.html`
  and published to `assets/image/tower/<slug>/` by
  `node tools/lab/tower-art.mjs <slug>` (docs/META.md, section 3c).
  **The shop around it is a grid of six tiles** — the ticket, the super
  ticket, a mystery gift (the three boxes, which never pay coins), an xp pack
  priced at the player's own level, and two boosts counted in ROUNDS and never
  in minutes (double coins on the next round, double xp on the next three) —
  plus, over the grid, a missed day of the daily road, caught up for a week at
  a share of its average worth. Every price is derived from the ticket or from
  the rates a round pays at (`packages/webshell/meta.js`, section 1).
  The wallet's two chips are the doors to the shop, here as on the map — and IN
  the shop only the blue one is a door, back to the album, because the gold
  one's door is the screen it is standing on; there is
  no GET TICKETS button, because a button that only exists once the wallet is
  empty teaches nothing before it is. **Every number that moves in a chip moves
  through one engine**, `Meta.fx` — the end screen's cascade, a reward flying
  out of its card, a purchase, a price, a shelf of doubles sold — so a screen
  that pays says so the same way every other one does (see
  [docs/META.md](docs/META.md)). The album is **the machine over the shelves**:
  the machine and the bet in a band at the top, then one shelf per rarity, and
  every shelf **opens on its own odds read against ONE ticket** — a track
  notched where a single ticket stands, the gain the bet buys hatched past it,
  the chance in a pill, the rarity and its count in the shelf's corner — so
  "more tickets, rarer stickers" is read before a ball moves
  (`lab/sticker-album.html`). A sticker the player has never had arrives on a flash, a shockwave and a
  plated gold NEW tag; a double **burns off** — embers out of a lava glow and a
  tag that whispers. **Neither card closes itself and neither sells anything**:
  the cross or the veil around it puts it away, and the one control left is DRAW AGAIN wearing
  the ticket and what the pull costs — gone entirely when the wallet cannot pay
  for it, since a control that cannot act is a wall. **A level's FIRST perfect
  round, and a round the map owes a sticker for, end ON THE END SCREEN and not
  in a card** (a perfect replay gets the one-or-two-star offer instead): the
  outro is the slow motion and the gold shine and nothing else — no word, the
  reveal plays and the score becomes coins, and then the three stars the screen
  has just lit BECOME three gift boxes where they stand, the rows giving their
  room to one line — pick one. The box picked opens and the row is replaced by
  what the round paid — its prize in the middle, the band's and the clean run's
  stickers either side — the rows under it say what each one is for, and **the
  way out lands with the prize**, the prizes flying into their chips under it
  (the motor's `onReveal` holds it until the pick, and the SPACE that replays
  with it; nothing times the pick: a tap on a box opens that box, a tap
  anywhere else lets the game open one). The bonus row
  carries one ad to pay **×5** what the box held, on a button that NAMES WHAT
  IT MULTIPLIES and follows with the price — `MULTIPLY YOUR COINS` and the
  shell's painted ×5 plate finishing the sentence, `watch an ad` under it at
  the size a price is read at — and it stays beside the way out, since it is a
  choice and not a step. A sticker is redrawn rather than multiplied, so that
  one says *one more* and wears no plate. A player who leaves mid-pick is paid
  the first box: the level's first perfect round is recorded already. Five and
  not three because the plates the shell ships are x2, x5, x10, x20, x50 and
  x100: an offer the player can SEE is worth more than a smaller one they have
  to read. A round with a star is offered the boxes FOR an ad on the end screen;
  a round with none is left alone. **The rewarded ad is a placeholder that says so on
  screen** — the web target has no SDK, and wiring one in is replacing the body
  of `Meta.ad`. **Every ad offer is OFF today, on every target**: `adsOn()` is
  opt-in (`CONFIG.ads === true`), so none of the offers above is drawn until a
  real network plays the ad — a placeholder in a store app is a fake ad, and
  every game is for an under-13 audience. What the player carries is **one band over the top of the
  frame**, the view system's rather than any screen's
  ([docs/VIEWS.md](docs/VIEWS.md)): the level, the coins, the tickets and the
  board's stars on one line, up on the map, the collection, the shop and the
  ranking, down on the title screen, and on the score screen only while a
  reward is flying into it. **All thirteen declare it**; a game is a sheet of
  twenty stickers and a manifest block, whose rates are scaled to what that
  game scores. **The unit is the round**: the ticket price and the xp rate are
  never typed — `tools/build/build.mjs` derives them from the game's reference
  round (`tools/lib/economy.mjs`, `web.meta.roundScore` where the objective is
  not the score), every gift pays a share of the ticket or of the level, and
  `node tools/lab/sim-economy.mjs` prints what a session earns in every game.
  See [docs/META.md](docs/META.md).
- **a game that declares `web.army` gets the BARRACKS on top of that** — the
  cards the player OWNS, and what a battle costs them. A round that deals a
  fresh random deck every time has nothing at stake; this makes the deck the
  player's and then gives a fight a price. Every card is two numbers read in
  that order — a **grade** and a **tier** (`E D C B A S`, the collection's own
  rarity ladder with one step under it) — and the tier settles a fight between
  two equal grades, so the one DRAW left in the game is two cards that match on
  both. The tier GAP is what the fight costs: the loser's tier standing above
  the winner's **WOUNDS** the winner, which takes the cell, pins the card in its
  hand slot for a turn and sends it to the INFIRMARY for 1 to 24 real hours,
  longer the wider the gap; the
  winner's standing above the loser's leaves the loser **STANDING**, and a won
  battle offers one of those as a PRISONER, who turns after 4 to 48 real hours
  (by grade) and then enlists. Neither wait is bought out with an ad: a
  wound, a prisoner and a squad's mission are all sat out. Four more doors on the
  hub — CARDS, INFIRMARY, PRISON and the COMMAND, plus a fifth, DEFENSE, in
  two tabs: STRATEGY, a
  5×4 grid the player fills with a flag, their cards and the objects each
  biome hands over, stormed on every return after 4 h of absence
  by their own roster in a mirror, and judged by playing the raid with the
  battle's own rules — the solidity is read in the report only — and REPORT,
  the last raid as its list of duels in the order of attack; and every
  one of them is a
  VIEW and not a card, because each is a place with a list to manage and a
  screen a stray tap can close is not a screen anything is composed on. CARDS
  has three tabs: CAMP (the roll of every card the camp holds and what it is
  doing), DECK and COLLECTION. The command has four: MANAGEMENT, RECRUITS,
  MISSIONS, REGISTER. RECRUITS spends the meta layer's own coins and rolls every grade, the
  three specials included. A grade the roster holds none of comes first: it is
  always on the shelf, at its lowest free tier, for `recruit.needPrice` coins,
  because a player stuck for a grade is a closed door and not a cost. MISSIONS
  sends a squad of two to five cards away for 20 minutes to 6 real hours on one of
  `web.army.missions.list` (fifty scenarios), on odds the squad's grades and
  tiers decide and the briefing prints live; the squad is out of every battle
  until it is back, the outcome is drawn at the departure, and it comes back
  with a report written in the scenario's own words — what it paid (coins, xp,
  tickets, a sticker, an officer) or what it cost (wounds, cards lost, coins).
  MANAGEMENT holds six posts (camp, formation, missions, infirmary, prison,
  kitchen), filled with the deck's own picker — a card at a post is out of the
  deck, the squads and every battle. **Every post is a gauge**: the officer's
  tier fills it and a TRADE that suits the post adds 10 % (every officer has
  one of thirty, printed on the back of the card, five per post), and the
  gauge buys a range — the captives offered, the deck's slots (12 to 20), the
  mission slots (2 to 6), the beds and the cells (2 to 9), and the odds of a
  good day in the camp, which draws one of forty events every two real hours
  and tells it at the village; every slot a gauge has not opened is drawn
  locked. REGISTER lists every card lost, with where and when.
  The layer says exactly one thing
  to the game — `CONFIG.army.deck`, read fresh by `Game.reset()` — and the
  battle hands back exactly one thing, `result.army`, which rides on `endRound`
  like the game's own stat rows; the motor knows none of it. A deck short of
  cards is filled with CONSCRIPTS rather than left short, since a battle the
  player cannot start is a closed door and not a cost. `packages/webshell/army.js`
  is the layer, `save.ar` inside `meta:<slug>` is the save, and `games/stratideck`
  is the one game that declares it. **Every card is a person**: `web.army.cast`
  names one officer per army, grade and tier (120), whose name, age, gender and
  lore are read on the back of the card, and whose portrait is cut four to a
  sheet by `tools/lab/cast-sheets.mjs` — plus each red officer again in the
  blue uniform, for a prisoner who enlisted (180 portraits); web-only, never
  preloaded (`CONFIG.artLazy`). **And every officer is ONE person**: the camp
  never holds the same one twice, whatever door they came through. A card
  played in a battle, sent on a mission or holding a post counts a service,
  and a victory promotes ONE of the cards that served it, one tier up (each
  rolls about one chance in five, `web.army.promotion`, and one is drawn among
  the rolls that came up) — the face climbs, the portrait and the back of the
  card keep the tier it was raised at, and a card says so on a PROMOTION card.
  A card lost is written in the register with its cause, told once on an IN
  MEMORIAM card at the village, and the tent may find it alive again. See
  [docs/ARMY.md](docs/ARMY.md).
- **a game that publishes `Game.codex` gets the CODEX** — every card of the
  game as a collection, the barracks' own codex for a game with no barracks
  (`packages/webshell/codex.{js,css}`): the books behind one switch with their
  progress, one card at a time in a carousel, the three filters on the seam
  and what the card is under it; a tap on the middle card opens it on its own,
  a shadow says how it is earned. The contract is four functions — `books()`,
  `items(book)` (`{ id, lv }`), `node(id, { w, ghost })` and `info(id)` — and
  `node` is the SAME builder the round draws its big card with, so a card read
  in the collection and the card in the hand are one object. A card is had
  once the map has opened its `lv` — unless `items` says `had` itself, with
  `info(id).lock` wording the shadow. Its door is the village role `cards`.
  `games/pawko` publishes it: fifty cards in four books (pegs, waves, charms,
  tricks), a corner tag per kind and a rim per rarity. `games/gearball`
  publishes it too: its 113 upgrade cards in five books (the biomes), a card
  had once it has been TAKEN in a round. Those cards are dealt two at a time
  when an electric marble reaches a charged socket — the round stops for the
  choice through `Game.held()` (docs/ENGINE.md), the socket recharges for 30 s,
  and the deal is one help card against one score, risk or legendary card,
  never told apart on screen. The look is chosen in `lab/gearball-cards.html`.
- **a game that publishes `Game.loadout` gets the LOADOUT card** — what the
  player takes into a round, picked before it starts
  (`packages/webshell/loadout.{js,css}`): a bar counting the slots
  taken, one segment a slot, every item of the game in ONE grid — the equipped ones lit with a
  check, the locked ones as dark silhouettes with a padlock and the level that
  opens them, from level 1 — what the tile in focus does under it, and PLAY
  at the foot. There are no slots to drop into: a tap on a free tile EQUIPS
  it and, past the slot count, the one equipped FIRST drops out (a queue); a
  tap on an equipped tile takes it off. The card opens with every slot
  filled, and PLAY is always live: a slot left empty is topped up with the
  level's own suggestion. `play(n)` in levels.js asks it on every level
  started from the map, the village, the end screen's NEXT or the ranking;
  never on a REPLAY (`__LEVELS__.replay`, the same hand again), never on the
  first launch, never on a load a tool drives (`?first=0`, `?force=1`). The
  pick starts from the player's last one (`loadout:<slug>` in `Store`), with
  what THIS level brings in first, tagged NEW, then the level's own
  suggestion. The contract is six functions — `title()`, `slots(n)`,
  `items()` (`{ id, lv }`), `info(id)` (`{ name, text, src }`), `suggest(n)`
  and `set(ids)`, which arms the next round (null: the level's own). An item
  is unlocked once the map has opened its `lv`, the codex's rule.
  `games/holepocalypse` and `games/parrynormal` publish it: their supers.
  The game takes the pick as it stands — the card already locks an item to
  the climb OPENED, so a game must never re-filter it on the level being
  played (a super found higher up stays the player's on a level replayed).

**The painted hub below is the home of three games** — `stratideck`,
`grudgeon` and `foldiers`, which set `web.home: "village"` — and every other
game's home is the casual front's (further down). The composition stays in
every manifest: the casual home reads its doors' pictures off the houses it
places.

**A game that declares `web.village` and keeps it as its home gets the
VILLAGE**, a view between the
title screen and the map, and it is the place the player lives:

```
title  ->  VILLAGE  ->  map  ->  round  ->  score  ->  VILLAGE
```

**The very first launch skips the front of that chain.** A player who has
never played — no level of the board played and the help never opened, or no
help mark at all on a game with no levels — sees no title screen, no village
and no map: the game opens straight on level 1 (a free round without levels),
the round's entrance plays, and the HELP card opens over the frozen round once
it has landed. Opening it is what marks the launch done, the score screen then
leads home like any other round's, and OPTIONS' erase row makes the next launch
a first one again (`packages/webshell/menu.js`, section 4c). **A game that
declares `Game.coach()` is COACHED instead of carded**: no Help card, the board
dims a little and the hand (a cursor on a desk) acts the first gestures where
they are played — `tap`, `hold`, `drag` or `swipe` — step after step, until the
player does them: a list of `{ gesture, at, to, path, also, begin, wait, when, hit, done, freeze, within }`
steps the game writes, played by the shell's `Coach`
(`packages/shell/shell.js`), its layer over the frame's own DOM. A step shows
the GOOD move when the game knows it (echomaze's true door, radiam's winning
turn), waits hidden on `when` as long as the round lasts (grudgeon's first
fight), ends on `done` — read every frame, whatever `when` says — and holds the
world with `freeze` in a real-time game: `"music"` stops the bed and its clock
dead with it, for a game graded on the beat (chainring), and a function is
asked every frame, so the hand can show first and hold the world only when the
move is due. The shell binds its listeners before the game's, so a press on a
held world gives it back before the game reads it. On a desk the cursor carries the
KEYS beside it, "or" and the keycaps pressed in time with its click: the step's
own `keys` (arcider's `["right"]`), or what the game's desk legend lists for
that gesture — SPACE for a tap or a hold, the arrow of a swipe's direction —
and a key press counts as the gesture. A `drag` is played by script, and
`Coach.hand()` says where its finger is and whether it presses, so a game
answers it as it answers a real finger (the aim of blight and bouncetry
follows it along a horizontal slide). `path(u)` bends that drag (the shield of
parrynormal, a ring of radiam), `also()` keeps a second point clear in the dim,
`begin()` runs as the step opens (step 0's before the entrance, which is where
a game lays out the board the lesson needs), `wait` is the seconds of play left
to the player before the hand shows, a NUMBER in `freeze` slows the world
instead of stopping it, and `within` drops an optional step that never came. A
`look` is the step with no gesture: it points at what is happening for `time`
seconds. **A coach repeats its gesture** — two or three times, in different
directions, with play between — because a move done once is not learnt; and
`node tools/lab/play-coach.mjs <slug> [--desk]` plays the whole lesson with a
bot and shoots each step into `dist/lab/coach/<slug>/`, failing on a step that
never comes: run it after any change to a coach. All twenty-one declare one; the hand
showing marks the launch, and the Help card stays on the foot bar.
**`?first=0`
turns it off for one load** — every tool that drives a build on an empty
storage (the views test, the events bench, `overlay-pop`, `shoot-screens`)
passes it, and a new one must too. It also keeps the loadout card shut, as
`?force=1` does: a tool that starts a level gets a round, not a question.

The title screen becomes a **SPLASH**: the logotype, the signature, two seconds
of them, and then the village opens on its own — the stacked menu in front of a
hub was the same list twice, read at speed by a player on their way somewhere
else. **PLAY is still the way in** and nothing about it moved: `#btn-start` is
hidden rather than dropped, the SPACE key opens the village from the splash,
and asking for a view already standing peels back to it instead of stacking a
second one, so the button and the timer can never disagree. From there the map is a BUILDING, and so are the
collection, the shop, the ranking, the daily road and the options: the painted
hub of `assets/image/master/<slug>-background-home.png` with the game's own
houses standing on it — **and the shop and the collection stand on that same
picture**, because they are rooms of this place rather than screens over the
round's backdrop, composed in `make village` (see [The lab](#the-lab)) and
read out of `CONFIG.web.village` by `packages/webshell/village.{js,css}`.
**Everything downstream then points back here** rather than at the map or the
title — the band's house chip (`View.home`, whose base view this is, and which
is gone from the band while the village stands bare), the end screen's first button, and the
ESCAPE that walks all the way out. The title screen becomes the front door a
player comes through once a session, which is what a front door is. It never
touches `#btn-start`: the motor's start button stays where the motor put it and
menu.js binds it to this view, so `startGame`, the SPACE key and
`Sound.unlock()`'s user gesture are the ones they have always been.

**The manifest says HOW a house announces itself and the shell says WHETHER.**
**A house moves and a house is lit, and they are TWO fields.** `notify` names
what the BUILDING does — `float` (it hangs above its own light), `breath` (it
swells out of its feet), `alert` (two hops and a wobble, then a long rest — the
rude one, for one house at a time) and `fade` (it goes and comes back, down to
a ghost and never to nothing, because a door that vanishes is a door nobody
finds again) — and `light` names what its HALO does: `blink` on a beat,
`flicker` like a failing tube, `random` on one long uneven cycle. A mill
turning over a flickering pad is one of each, which one field of seven could
not say. **A fifth pulse is not a signal at all**: `cloud` is WEATHER — it
carries the object across the whole frame while it breathes and hazes, three
motions at once on three rhythms divided out of the one number `every` names
(the crossing, then it over 7 and over 5, coprime so they never come back into
phase). `every` runs to **ten minutes** here and to a minute everywhere else,
because a crossing is not a beat: a house that hopped once every ten minutes
would read as broken, and a sky that crosses in ten seconds is a flock of
birds. Two fields exist for this pulse and no other — `drift: "right"` sends it
east instead of west, and `breathEvery` puts the vapour on its own clock when
it should work faster than the wind carrying it. It is what the three shared
cloud sheets are for, it wants `always` because nothing is ever waiting behind
a cloud, it should carry no halo (light lying on a pad is the ground's, and a
cloud has no pad), and a crossing that names no `delay` starts part-way through
so the sky is never empty. Each carries its own two numbers — `every` / `delay`, `lightEvery` /
`lightDelay` — where the first is how long one turn takes and **the second how
late it starts**, which is what keeps two houses wearing the same pulse from
beating as one object; that is a composer's judgement, so it is written per
house rather than derived. `badge` names where a number sits, and **a badge is
about the NUMBER**: the collection counts the tickets that pull the machine
(ordinary plus super), the shop the tickets the wallet can pay for, the daily
road today's gift, the map a board nobody has opened. Not "is there something
there" — a boolean written into a badge is the word "true" standing over a
house. **The collection and the shop announce themselves ONCE**: their badge
is there to say the room exists, and it is gone for good the first time the
room is opened, by a door or by a chip of the band (`MT.visited`, `save.o` in
`meta:<slug>`, erased with the save) — the dot on the band's collection chip
with it. What has a clock keeps its badge every time: today's gift and its
countdown, the barracks' rooms. Neither half guesses the other —
**except where the house declares `always`**, which takes the question away for
both fields at once: that one runs because the composer wanted a building that
moves, a beacon or a mill or a light that comes and goes, and it never waits on
the meta layer for permission. Its badge still answers to what is waiting,
because a number is about the number.

**`layer` is the composer's hand on the painter's order.** The houses are drawn
in the order the manifest lists them, sorted by `layer` first and by the FEET
inside it: a house whose feet are lower is in front, which answers it on its own
for everything standing on the ground. A cloud does not stand anywhere — its
feet are up in the sky, which would put it behind every roof — so `layer` is a
whole number, absent from almost every house, that says which plane it is on. It
stays a **sort key and never a `z-index`**: a z-index would make every house its
own stacking context and take the halo out of the ground's light
(`packages/webshell/village.css`).

**A house's halo carries its own colour**, `halo.color`, and a house that names
none inherits the game's accent as every village did before it: a hub is a
painted scene with its own lamps in it, and one accent under six buildings
makes them read as six copies of one object. **The cheapest building is
`art: "empty"`** — a box with no picture in it, laid over a lamp the hub was
already painted with, carrying a halo, a badge and a door and drawing nothing.
It is the one `art` that is not a role the game adopted.

**The words are the player's, and they are on.** Every door wears its role's
own name under its feet and every one of them is shown, in every game, so a
player opening the village for the first time is told what each building is.
One row in OPTIONS hides them all at once (`Settings.labels`, persisted as
`names` in `webSettings`, and only the player's own switch turns it off) — it
is not a field of the composition, since a village where three buildings were
named and three were not is the worst of both.

**The light cycle is OFF in the shell** (since 2026-11-16: played in the
Android WebView, its full-frame filter and blended sky made the hub flicker,
and a version made of plain veils flickered more). `packages/webshell/village.js`
ignores `life.cycle`; the hub is the painting, the houses, their halos and the
clouds. What it was, for the day it comes back:
**The scene is not a photograph: the light BREATHES.** `life.cycle` passes the
hub through its own painted light, out into `warm`, back through it and out
into `cold`, over `seconds` (two minutes by default) — and it is a CYCLE rather
than a clock. Reading the player's real hour was the first answer and it was
the wrong one: a difference nobody can SEE, because nothing moves while they
are looking at it. A slow Ken Burns on the ground was the second, and it went
for the opposite reason — the houses are placed in the design space and do not
move, so a drifting backdrop under fixed buildings reads as the picture
sliding. **Whatever moves here has to move all of it**, and a breath does: the
brightness is on the ground and the tint is laid over the HOUSES too, in
`soft-light`, because light that stops at the buildings is a filter on a
picture. It passes through ZERO twice per cycle, which is where the hub is
exactly as it was drawn. All of it is keyframes — no clock, no interval, no
formula in JavaScript — so the cycle watched in the lab page is the cycle the
player gets.

**A door nobody built mostly does not matter**, because the band over this view
is already the way to the ranking, the shop, the collection and the map, and
**HELP is the map's** — level 0 opens it on every board, so a house for it would
be a second way to one place and six buildings is what a sheet holds. The one
hole worth plugging is OPTIONS, which nothing else carries, and where it is not
a building it is the corner control it is on every other screen
([docs/VIEWS.md](docs/VIEWS.md)). A game with no `web.village` keeps the menu it
has today, byte for byte. Today `chainring` is the one village composed; the
artwork is cut and adopted for all thirteen.

**A game loads with ONE front, and every game loads with the same one: the
CASUAL front** — [docs/FRONTS.md](docs/FRONTS.md) is the plan of record. It is
the front a mobile player already knows: the doors as big labelled buttons
around one Play that shines, a glass top bar, the levels as a board of roads on
floating islets, a ribbon and a card over the score. **A game writes nothing to
get it.** `DEFAULT_FRONT` in `tools/build/build.mjs` is the front of every game
with a `web` block, what it looks like is the package's own
`packages/front-casual/defaults.json` (the settings chosen on triverse), and
what a game's board stands on — theme, ground, five islets, summit, clouds,
floaters — is read off the map library's record of that game,
`assets/image/map/islets.json`. A manifest's `web.casual` block holds only what
that game changes, merged over the defaults field by field; a game the library
does not list yet gets its levels as cards. **The home is a second question,
and it is the one exception: `web.home: "village"`.** Absent, the front draws
the home — the buttons — and there is no title screen in front of it. With it,
the painted hub above stays the home and the title screen keeps its two
seconds, under the same front: its buttons, its top bar, its board of islets
and its score screen. `games/stratideck`, `games/grudgeon` and `games/foldiers`
are the three that set it, and that one value is the whole of their exception:
there is one source, and no second code path to keep. (`web.front: "village"`
still names the web layer's own front — the shell's band and forking road
around the hub — and no game asks for it.) **A front is a package of its own**,
`packages/front-casual/`, because two designs sharing one stylesheet and one
script break each other: `FRONTS` in `tools/build/build.mjs` hands its files to
the games that load with it (appended in a single-file build, two more shared
files `front-casual.<hash>.{css,js}` in the split one), **the shell knows no
front by name**, and a front owns no state — the save, the wallet, the levels, the economy and
the round are the shell's. The contract is three things. The home is the view
the shell calls `village`: defined under that name, declared the base view and
published as `window.__VILLAGE__`, so PLAY, the way home, the end screen's
first button and ESCAPE lead to it with nothing else changed. The doors are the
shell's, `window.__DOORS__` (`packages/webshell/doors.js`): what waits behind
each, its word and its tap, for whichever front draws them. And
`window.__FRONT__` is `{ name, map, splash }`, where `map` is an optional skin of the
level map (`levels.js`, `skin`), read through `__LEVELS__.info(n)` and started
through `__LEVELS__.play(n)`, and `splash: false` says the home wears the
logotype itself — the title screen is then never shown: the home opens the
moment the game has loaded, and ESCAPE stops on it (`menu.js`, `direct`; the
casual front sets it wherever it draws the home, and leaves the splash where
the painted hub is kept: the shell's village is loaded first, so the front
finds its handle and draws no home of its own, no toy either). Three things are re-dressed and never replaced,
because the shell writes to their nodes: the **wallet band** (every reward
flies into its chips — the casual front restyles it as a top bar, a level medal,
coins and tickets with a `+`, the gear, and keeps it up over the score), the
**end screen** (the motor's nodes keep their order of arrival, `order` moves
them, one card of the front's own stands behind the figures, and the way out
clicks the shell's own buttons) and the **cards** (`__MODAL__.open`, the front's
content). The casual stages are the BOARD (`stages.layout: "board"`, the
default; docs/FRONTS.md, *The board*), or, as `"cards"`, a "how to play" card
then the bands as cards that open and shut on a tap, gold and shining once
every star of one is earned. **Behind the
home's buttons runs a TOY** (`toy.js`, the *Toy* section of
`lab/mobile-menu.html`): the stickers the player owns — one when the home is
come to, one more out of the album's door for every 15 s nobody touches the
screen, one just won at once and ringed in gold — as ONE plaything a day, picked by the
game off the shell's clock (bouncers, a ball pit, bubbles, an orbit around the
character, a board the player dresses), plus the extras that are there every
day: a character that answers a poke, sulks and falls asleep as the shadow of its sad picture,
a sticker that peeks from behind a button, a held finger that draws the objects
in, a Play that hops, and a wallet that lets go of what it holds — on the home
only, a tap on the coins or the tickets lets one out (a coin bounces, a ticket
falls like paper), the figure going down as it leaves and back up as it comes
home, with nothing spent. It takes no door's tap, turns only while the home is
the screen, and `web.casual.menu.toy` retunes it or turns it off
([docs/FRONTS.md](docs/FRONTS.md)). What it looks
like is `web.casual` — `look`, `menu`, `stages`, `end` — which is the *Copy
settings* of the three lab pages that chose it (below); one layout per screen is
built (the menu's dock, the end's ribbon card) and two for the stages (the
board, the world cards). Every class of that package starts with `cz`: `.pop`
is the motor's callout class and `.mt-` the meta layer's prefix.
`make test GAME=<slug>` holds the view contract on it, with the front's own
home (`vipera`) and with the painted hub kept (`stratideck`).

It reads `window.__WEB__` — a plain list of motor references, never behaviour, so
the motor knows nothing about the front end. An *online* leaderboard and
progression are still `packages/meta` (phase 5); the score shown is the one the
motor has always written on `endRound`.

The web menu is **bilingual FR/EN**: the strings live in `packages/webshell/menu.js`
and the language is the player's own choice in OPTIONS (persisted, and it wins),
then `?lang=` (the site passes its own choice to the iframe), then
`CONFIG.web.lang`, then the browser. Changing it rewrites the screen instead of
reloading it. A game overrides any string — its tagline included — from a
`web.copy` block in its `manifest.json`, which the builder injects as
`CONFIG.web`; there is no second place to write game copy, and
`web.copy.fr.tagline` is where a game's intro sentence is translated, its key
words and their `<b class="w-…">` classes included.

**The game itself is translated in the same block**, by
`web.copy.<lang>.strings` — a dictionary whose key IS the English string a game
writes, so there is no key to invent and a missing entry falls back to the
English. The motor applies it where it WRITES a word (`CONFIG.copy`, `Pop.show`,
`Pop.text`, `HUD.setLeft/setRight`, `endRound`'s title and rows), which is why
no `game.js` had to change for the round, the HUD and the end screen to switch
language with the menu. The one thing a game does itself is the string it
BUILDS: `"x" + mult + " streak"` reaches the motor already assembled, so the
game wraps its own literal — `Lang.t(" streak")` — and the same goes for
anything it paints on the canvas. **`make text` is the gate**: it prints
`N untranslated` per game and a game is done when it reads *fully translated*.
See [docs/ENGINE.md](docs/ENGINE.md#lang--the-game-in-the-players-language).

`packages/frame-web/frame.css` is the third web-only layer: on a window wider
than the portrait frame it dresses the empty bands and draws a device bezel,
from the theme tokens the SKIN already defines. It is inert below `62/100`, so
the site's 9:16 modal and every phone are untouched. The margin it needs comes
from `CONFIG.layout.framePad`, which `packages/platform/web.js` defines as an
accessor — the only knob the motor grew for it, and it is 0 everywhere else.

**The web target has two destinations.** `--dest=site` (the default) writes the
split build: `engine.<hash>.js`, `boot.<hash>.js` and two stylesheets shared by
every game, then `<slug>/{index.html, config.<hash>.js, game.<hash>.js, assets/…}`. The four scripts are the same sections in the same order as the
single file — they simply run at global scope instead of inside one IIFE, which
is why a game needs no change to be split — and the assets are files, not base64
(~33% smaller, and cached). `--dest=itch` writes one self-contained
`dist/itch/<slug>/index.html` instead: an itch project is uploaded alone, so it
has nobody to share a cache with.

`--check` rebuilds in memory, compiles every inline script (a game whose
`game.js` no longer parses fails it as `SYNTAX`) and compares byte for byte. A DIFF means someone
edited an `index.html` directly, or a source changed without a rebuild; it is the
CI gate. The template is a build unit too, so `template/game-template.html` never
holds a second copy of the motor.

The builder splits `game.js` at the section 6 banner and injects the motor
between the two halves, so **the banner comment lines are structural** — do not
reword `6. GAME`, and do not reorder the sections.

`node tools/build/extract.mjs` is the one-shot that created this layout from the old
single-file games. It only needs re-running if a game's `index.html` becomes the
source of truth again, which should not happen.

## The guide

**Every rule of a game lives in one place, its guide** —
`packages/webshell/guide.js`, a card of a fixed height over whatever is on
screen (a round included, which it pauses): a contents page grouped by chapter,
then one page at a time with previous, contents and next. It is the web
target's; a playable has no guide and keeps the cards it has.

- **The contract is one function**, `Game.guide.chapters()` →
  `[{ key, label, pages: [{ id, title, eyebrow, pic, rows, text, lv, node }] }]`,
  every string already through `Lang.t`. `lv` is the level that first deals
  the idea: until the board opens it the page is **locked** in the contents,
  `???` and the level, as the codex does — a biome stays a discovery. A page
  opened BY NAME opens whatever its level, since the player has just met it.
- **A page SHOWS before it tells.** `pic` is drawn first, and every page that
  can have one has one: a canvas painted by the round's OWN renderer with its
  `ctx` lent for the call (slipdeck's `cardsPic`, bridgessa's `trickPic`), one
  of the game's cards (`jokerNode`, `favourCard`), or an image src out of
  `CONFIG.art` (a cut object, an enemy, a power-up). `rows` is what a thing
  pays or costs as a table — `[[label, value, colour?]]` — never a sentence of
  figures. `text` is then two or three short sentences of prose, ONE string
  whose paragraphs are split on a blank line (`"…\n\n…"`; text, never
  markup — save `<b>…</b>`, the one tag let through, for a key word), and `node()` an optional live part under them (slipdeck's poker
  chart, bridgessa's contract being played). A picture drawn before any round
  must not read round state: guard what is unset until `reset()`.
- **Three ways in, one book.** The Help card keeps the sentence and the demo,
  and ends on one line, *Tap {book} for more help*
  (FR *Appuie sur {book} pour plus d'aide*), the book drawn in it: it says
  that a notice wearing the book opens its page, and a tap on the line opens
  the contents over the card. A game whose table explains
  itself on a tap calls `__GUIDE__.open(id)` — the page of what was tapped,
  not a card of its own (`games/slipdeck`, `games/bridgessa`: their `TIPS`
  are the guide's pages word for word, so a rule is written once), and says
  so once, on top of the guide's contents (`web.copy.helpAura`, beside
  `Game.helpAura()` wearing the aura) rather than on the Help card. A card that
  shows LIVE state or carries an action — a joker's counters, a favour's Use
  button — stays the game's card and carries a button to its rule's page.
- **A room of the shell explained in the guide names its page**:
  `__GUIDE__.here(fn)` registers a function that returns the page id of the
  room on top, and HELP opened over that room opens the guide straight on its
  page instead of the Help card — the contents are one tap away. The barracks is the one user (`packages/webshell/army.js`,
  `guidePage`: `camp-deck`, `camp-infirmary`, `camp-prison`, `camp-defense`,
  `camp-posts`, `camp-recruit`, `camp-missions`, `camp-register`), and a post's
  name opens `post-<key>`. Those ids are the contract with stratideck's guide.
- **The contents come back to where the player was**: going from a page to
  the contents lands with the page read last centred and its row dashed in the
  accent (`guide.js`, `last`), never back at the top of a long list.
- **A card that scrolls says so**: every modal card watches its scrolling
  part (`.mt-body`, `.web-pbody`, `[data-scroll]`) and wears a bobbing
  chevron at its foot while something is still under the fold
  (`packages/webshell/view.js`, `moreCue`), above a footer marked
  `data-foot`; a tap on it scrolls on.
- **One idea, one title, one description.** A thing the game explains — a
  monster, a power, a rule — is written ONCE: its name is the page's `title`
  and its rule the page's `text`, one row each on the copy desk however many
  paragraphs it holds. An entity keeps both in its own table (`name`, `text`)
  and every place that shows it reads them from there — its guide page, its
  loadout or codex card — so no second sentence about it exists anywhere: no
  notice sub, no `lines` split across rows, no second table of "more".
- **A mechanic met for the first time is a notice, not a card**:
  `Notify.learn(id)`, once per player, and nothing else to write — the notice
  reads "New: \<the page's title>" ("Nouveau : …", the motor's own words) and
  its line in the "!" log opens page `id`. The round is never stopped to
  teach, and it is never flooded either: the page is marked **NEW** in the
  guide at once (a tag on its row, a count on the round's book, gone when it
  is read — or all at once, by the *Mark all as read* button the contents
  carry at their foot while a page is NEW), while the notice waits its turn — nothing in the first 5 s of a
  round, then one at a time, 10 s apart, two a round, and whatever is left
  said once as the round ends ("9 pages to read in the guide"). A mechanic the
  Help card already shows (the gesture, the first sentence) is not learnt at
  all.

## The painted artwork

Every game ships six pieces of painted art, and **a file name is the whole
declaration** — no manifest key, no `ASSETS` edit, no per-game wiring:

| `assets/image/master/<slug>-…`       | where it is used                                                     |
| ------------------------------------ | -------------------------------------------------------------------- |
| `-background-phone.png`              | behind the intro and the end screen — **never behind the round**     |
| `-background-phone-<name>.png`       | the same, one per band of the climb (`echomaze`, `radiam`)           |
| `-background-desk.png`               | the bands around the frame on a desktop window (**web target only**) |
| `-background-home.png`               | the ground the VILLAGE stands on (**web target only**)               |
| `-title.png`                         | the logotype, replacing the app icon **and** the CSS `#intro-title`  |
| `-character-{sad,neutral,happy}.png` | the end screen's face, picked by the star count (0 / 1–2 / 3)        |
| `-object-<name>.png`                 | a **sheet to cut**, never a role — below                             |
| `-sky-<name>.png`                    | a panorama a game draws on the canvas behind its round (`arcider`)   |

**An OBJECT is not in there.** `assets/image/master/` holds what a game owns
outright plus the raw sheets; every object cut out of a sheet — the decor pool,
radiam's beads, the album's stickers, slipdeck's court cards — lives in
`assets/image/object/` and is named by the game in `art.objects` of its
`manifest.json`, because a folder of cuts cannot say which of two files with the
same shape of name is the one that ships (below).

**One prefix belongs to no game.** `assets/image/master/game-object-*.png` is a
sheet the **web shell** owns, and there are several — the gift boxes the daily
strip and the three-box ceremony draw, plus the shell's **instruments**: the
coin a wallet counts, the ticket it spends on a pull, the bolt an xp bar fills
with, the star a level is cleared with, the trophy a finished board earns, the
four-leaf clover the collection is counted with, the plate that says a
seventh day pays five times over, and the hand the Help card acts a gesture
out with. Those were stroked pictograms
and a stroked pictogram reads as a tool's chrome; the web shell is a game. A
cut is **renamed** in `SHELL_CUTS` and the rename is the declaration —
`reward-08` says nothing, `coin` is what the shell draws — and five of the
roles are the names `menu.js` already calls its pictograms by, so `icon("coin")`
finds the painted piece and falls back to the stroke in a build with no
artwork. One swap, and the wallet, the shop, the album, the daily road, the
level map and the end screen's three stars turn painted together. It cuts like
any other sheet and it
cannot be adopted (there is no manifest to write the choice into): the shell
names its own pieces in `SHELL_CUTS` of `tools/lab/encode-art.mjs`, they land
in `assets/image/shell/` rather than `assets/image/embed/`, and the builder
injects them as `CONFIG.shellArt.<camelRole>` on the web target only. Same
shape as `assets/image/brand/newrare.webp`, the studio mark every title screen
signs itself with. Nothing may ever be called `game`.

**Not every sheet under that prefix is the shell's, though, and the second kind
is SHARED MATERIAL** — scenery no game owns and any game may use. The three
cloud sheets (`game-object-cloud-{big,flat,haze}.png`, 22 cuts) are the first
of it, and they exist for the village's sky. A cloud is not the shell's: it
stands on ONE village, at a place that game chose, so it is adopted exactly
like a cut of the game's own sheet — `art.objects` →
`assets/image/embed/<slug>-<role>.webp` → `CONFIG.art.<camelRole>` — and only
the villages that place one carry the bytes. **The role is the cut's own name
with the prefix taken off**, so `game-cloud-haze-03` is `cloud-haze-03` in all
thirteen and there is nothing to invent. It is a `decor` house like any other,
and the village's z-sort by the foot of the object puts a cloud dropped high
behind every building on its own. Adopt it by clicking it in the SHARED CUTS
palette of `make village`, or
`node tools/lab/cut-objects.mjs game-object-cloud-haze --adopt 3,6 --into <slug>`
— `--into` is which game, and a sheet the shell names in `SHELL_CUTS` refuses
it. Clouds are **web-only** art, for the same reason the houses are: the
village is the web menu's own view.

**A shared FRAME is the one piece of shared material that is not cut.**
`assets/image/master/game-frame-<theme>.png` (ice, lava, slime, mud, water,
wind, knight-blue, knight-red) is a whole portrait overlay, transparent in the
middle, laid over a round for a moment — there is nothing to take apart, so it
stays in the master folder and a game names it in `art.objects` as it would a
cut, `"frame-ice": "game-frame-ice"`; `encode-art.mjs` reads it from there and
fills it to 720x1280 (`FRAME`), and it reaches the game as
`CONFIG.art.frameIce`. `games/holepocalypse`'s time freeze is the first to
wear one.

`assets/image/master/` is the **master**: what came out of the image model, up to
2172 px and ~2 MB apiece, 121 MB in total. It ships nowhere. The shipping cut is
`assets/image/embed/`, WebP sized for the 720×1280 design space, ~35 KB a piece and
~270 KB of base64 per game — which is what makes painted screens fit inside the
5 MB creative at all.

```bash
node tools/lab/encode-art.mjs             # every game, skipping what is fresh
node tools/lab/encode-art.mjs vipera      # one game
node tools/lab/encode-art.mjs --list      # what would run, and why
```

**`assets/image/embed/` is committed and the build never encodes it** — same contract as
`assets/motor/font/` and `assets/audio/sfx/`: a shipping-ready input, not a build output.
Encoding needs headless Chrome (~1 s an image), and `tools/update.mjs` has to
stay fast. Run `encode-art` when the artwork itself changes, then
`tools/update.mjs`.

The builder injects what it finds as **`CONFIG.art.<camelRole>`** — a data URI in
the single-file builds, a hashed file in the split site build, with nothing
target-aware in the art itself. `packages/shell/shell.js` (the `Art` module)
puts the background, the logotype and the character on the screens; a game that
wants to draw one of its own files on the **canvas** reads it from `ArtImages`
(`games/slipdeck` paints `ArtImages.cardKing` into its court cards). Adding a
new kind of art is adding a file: `<slug>-<name>.png` becomes
`CONFIG.art.<camelName>`.

The two rules that hold this together:

- **The artwork is not drawn behind the round unless a game asks.** Most
  gameplays are balanced against the flat ground their SKIN paints, and a
  picture under the world costs them contrast. A game whose world reads over its
  scene sets `CONFIG.sceneArt = true` and then stops painting its own opaque
  ground, asking `Art.scene()` in `render()` — `slipdeck`, `marshmelt` and
  `radiam` are the three, and each of them replaced a purely decorative ground
  (a felt fill, a pre-rendered cavern, a wall of gears embedded as a JPEG).
  `chainring` left the list: its round paints a kaleidoscope per biome, in the
  hues opposite its rings, because a picture could not promise that contrast. `radiam` is the one whose scene changes
  per band, so its round wears the world it is playing. It is a CSS
  layer under the canvas, so it costs nothing per frame; the scrim over it is
  the `--scene-scrim` token a SKIN can raise. See
  [docs/ENGINE.md](docs/ENGINE.md#configart--the-painted-artwork).
- **Four of those cuts are the decor pool, and the shell places them itself.**
  A cut adopted with `--as decor` takes the role `decor-NN` and reaches
  `CONFIG.art.decorNN` like any other picture, and `Decor` — a module of
  `packages/shell/shell.js` — scatters one to three of them over the end
  screen, the web menu's panels, the pause card and the level map. **A game
  names none of them and calls nothing**: the pool is whatever `decor*` keys
  exist. Three pieces on a screen is the ceiling, every piece bleeds off an
  edge, none of them takes a tap, and **none of them is ever over a round**:
  a bobbing piece over a live world was re-rastered over the canvas every
  frame, on every game, and it went for the frame rate.
  `CONFIG.decor = false` turns it off. See
  [docs/ENGINE.md](docs/ENGINE.md#decor--the-games-own-objects-on-the-screens).
- **A sheet of objects is material, not a role.** An image model asked for a
  gear returns a wall of sixteen, so `assets/image/master/<slug>-object-<name>.png` is
  a **sheet to cut**: `encode-art.mjs` skips it and
  `node tools/lab/cut-objects.mjs <slug>` takes it apart into
  `assets/image/object/<slug>-<name>-NN.png`, one transparent PNG per object (577 of
  them across the thirteen games). **Nothing ships from there until the GAME
  names it**: `--adopt 1,4` writes the role into `art.objects` of
  `games/<slug>/manifest.json` — `"gear01": "radiam-gear-01"` — and from there
  the usual pipeline gives `CONFIG.art.gear01`, `ArtImages.gear01` on the
  canvas. Adopting moves no file and copies none: a cut exists once, and the
  choice is a line in the game rather than a second name on disk, because
  `radiam-ball-blue-01.png` ships while `radiam-ball-blue-09.png` beside it does
  not and no rule over names can tell them apart. The adoption is manual on
  purpose: every file under `assets/image/embed/` is embedded in every build of
  its game. **`--grid 5x4` is what several sheets of the same
  picture need** — the cuts are ordered by AREA otherwise, and a recolour whose
  halo is a few pixels wider silently reorders every index after it; with a grid
  the CELL is the identity, so object 7 is the same design in all six sheets.
  `games/radiam`'s bead is that case: twenty designs in six colours, one style
  per pair of levels. See [docs/ASSETS.md](docs/ASSETS.md).
- **The store listing images are made from these pieces too.** A capture, the
  character, two or three adopted objects, the logotype and one punchline out of
  `store.copy` in the manifest. `lab/store-card.html` is where one is composed
  by hand — two layers, every piece dragged onto the card and placed on a
  magnetic grid, the tagline included: it is a palette tile like the rest, its
  line is picked by number out of the manifest and **never typed**, and one
  Save writes the card in both languages. Saved as a layout in
  `lab/store-presets.json` (*Apply layout to all games* makes it every game's layout for that format, each with its own pieces) and written straight into
  `assets/image/google/{en,fr}/` and `assets/image/itch/` — one language,
  itch's images carry no text (`make store`);
  `tools/lab/shoot-store.mjs`
  is the batch, and it shoots a game with its saved layout when it has one. See
  [docs/ASSETS.md](docs/ASSETS.md#the-listing-images-come-from-assetsimagegoogle-and-assetsimageitch).
- **Never create the artwork.** Like the app icon, it is the user's. A game
  without it degrades on its own — the icon comes back, the CSS title comes
  back, the end screen keeps its flat tint — so never generate, draw or embed a
  placeholder.

## Prototypes — a raw page, outside the motor

A prototype answers one question: *is this mechanic fun?* It is one
self-contained HTML file, written from scratch:

```bash
prototype/wheel-of-fortune.html      # open it in a browser — that is the loop
```

The rules, all of them:

- **One file, no build, no server.** Opening it over `file://` must be enough.
- **No motor.** Do not copy `template/`, do not read anything out of
  `packages/`, do not write a `manifest.json`, do not create anything under
  `games/`. A `<canvas>`, a `requestAnimationFrame` loop and a pointer handler
  are the whole scaffolding.
- **No ceremony.** No intro screen, no CTA, no end screen, no sfx, no icon, no
  FR/EN copy, no catalogue entry, no `TODO.md` line. Keep the numbers as plain
  `var`s at the top of the file so they are quick to change, and print debug
  text straight onto the canvas rather than building a panel.
- **It may be ugly.** Placeholder colours, no juice. What has to be right is the
  mechanic and how it feels under a finger.
- **Portrait if the idea is portrait**, but nothing here enforces 720x1280.
- **English in the file**, like everywhere else in the repo, and **normal
  case** like everywhere else too — a debug line reads `Max height`, not
  `MAX HEIGHT`. A prototype has no design to protect, so it does not carry an
  `upper()`: what it writes is what it shows.

Hand back the path to open, and stop there. Tuning, balancing and benchmarking
are separate requests: a prototype that answers its question has done its job.

### When a prototype is validated

Converting it into a game is a **new request**, and it runs
[How to create a new game](#how-to-create-a-new-game) from the top — the four
sources, `CONFIG`, the SKIN, the one-sentence intro with its animated demo, the
sfx, the manifest, the catalogues. Only the gameplay travels: port the update /
render / input functions into the `Game` module and drop the prototype's own
loop, canvas sizing and scaffolding, which the motor already owns.

The prototype file stays in `prototype/` afterwards, as the record of where the
idea came from.

## The lab

`lab/` holds standalone HTML tools: a design catalogue or a bench for one piece
of the motor — `overlay-pop.html` is the `Pop` catalogue, every style of the
motor's own table and `Pop.text` fired in a game's web build (`make events` →
`/pop`, so it can never drift from the motor),
`game-title.html` is a rack of ready-made
`#intro-title` looks — one pick per game, rendered in that game's own name and
palette, exported as the CSS block to paste into its SKIN,
`gacha.html` is the rack of **sticker-draw ceremonies** — eleven ways to hand
over one sticker (gumball, gashapon capsule, chest, foil pack, wheel, orb, then
peel, blister, claw, hatch, press), each in the album's own chrome, in any of
the thirteen palettes, with its duration printed beside it because a draw is
watched dozens of times. **The gumball won the first round and it is a physics
sim**, tuned from that page's own knobs (gravity, bounce, ball count and size,
slosh) and ported into `packages/webshell/album.js`. The five added after it
answer the criterion the first six surfaced: **a ceremony that plays the same
keyframe every time stops being watched**, so a candidate now earns its place
by having something that CHANGES (the crack, the cell, where the claw goes) or
by being short enough that repetition costs nothing (`peel` and `press` are
about a second). The ones that stand beside the winner are the record of what
it beat, and the page's header also lists what was turned down and on which
rule — a plinko board, a lottery blower, a slot reel.
`gear-decor.html` draws the cogs `tools/lab/shoot-gears.mjs` shoots into
`assets/image/gear/` as transparent PNGs to lay over a screenshot,
`store-card.html` is the store listing composer — a real frame of play dressed
with the game's own character, objects and logotype and one punchline of its
manifest over it, printed FR and EN at once, in five formats (`phone` 1080×1920 for Play and itch, `desk`
1920×1080 for the Play tablet slot, `itch` 630×500 for the itch cover,
`feature` 1024×500 for the Play feature graphic, and
`multi`, three phone slots composed as one picture and cut at the seams on
save, so a motif carries from one gallery screenshot to the next). It is
the one lab page with a server of its own (`make store`,
`tools/lab/serve-store.mjs`), because it lists what a game owns and writes the
image it composed into `assets/image/<store>/<lang>/`, neither of which a
`file://` page
can do; `tools/lab/shoot-store.mjs` shoots the same page for the batch,
**The bench for what a game says and plays is two pages over one scan**, one
per question: `game-events-message.html` (`make events` → `/`) is what the
player READS — every `Pop.show`, `Pop.text` and `Notify.say` of the `game.js`
in source order, grouped into the beat they fire together on — and
`game-events-sound.html` (`/sound`) is what the player HEARS — **one card per
clip**, the file of `assets/audio/sfx/` it is cut from and how long the cut is
at the top (or the house kit variant it plays), and under it every line of the
game that plays it with the volume that line asks for. The background
bed is on neither: it is the game's music, cut by hand (docs/MUSIC.md). The
card is the clip and not the line because eighteen cues in a game are seven
clips: one decision, offered once. **A sound is shaped on its ROLE, never on a
line**: the kit variant is the one source of truth for what a key sounds like —
its files, their cuts, how they end, their pitch — and a line owns its VOLUME
and its RATE, in that game's source: two magnetic sliders (the rate 0.5 to 2,
in steps of 0.05), the rate played on top of the variant's own pitch. **↺**
beside the rate puts it back at ×1, and apply takes a constant rate out of the
call. A rate the code BUILDS — a ladder, a combo climbing — is the game's
melody: heard on the slider, refused by apply. **The variant is
edited on its card**: the kit button opens the kit page's own editor under the
header — each take's waveform cut by its grips, its end, its pitch, a take
added or removed — and under it **the ten files of the library whose wave looks
most like the active take** (`/api/sfx-like`, `tools/lab/shape-sfx.mjs`: the
envelope, where the spectrum sits and how wide it spreads, compared from the
onset; cached in `dist/lab/sfx-shapes.json`), plus a search over the whole
library; hover hears a file as the take would play it, a click puts it in the
take, + adds a take. A variant is every game's that maps a key to it, so the
card **wears the thumbs of the other games playing it** (`/icons/<slug>.png`,
read off `/api/kit`'s users) and its sound button says who shares it
(`shared · 4 games · 2 validated`). **A sound another game plays is read-only
on the card** — heard, never tuned; changing it for every game is `/kit`'s job.
**Leaving it only ever touches THIS game**, through **Change sound**: its first
row, *New sound for <game>*, copies the variant — its draft included — into one
of this game's own (`<role>/<slug>`, renamable, `role/name` for another role),
moves the key to it and opens its editor; every other row is an existing
variant the key moves to. **Two lines sharing a key are split** by the scissors
on a line: it gets a key of its own (rewritten in the call, mapped in the
manifest to the same variant, so it sounds the same until its own card moves
it), and the last line of a key never leaves it. No other game is ever
remapped from this page. Apply writes the variant into `kit.json` and re-cuts its takes before
anything else, and moves no game's version: the kit is every game's. The **kit selector** beside the kit button, which moves a key to
another variant, is the file picker's menu and not a `<select>`: **hovering a
variant plays one shot of it**, levelled as it will ship (a draft edited on a
card included), and the arrows do the same from the keyboard. **Every cue line says
when it fires**, under it: the conditions it sits in, outermost first
(`if (combo >= 5)`, `case "gem":`, `else ← if (shield)`, the callback of a
timer), the comment above it, and what fires WITH it — the callouts with their
style and word, the notices, the juice, the other cues, as the message page's
tags — read off the source by `scan-events.mjs` (`cueContext`); a click opens
the code. **A variant signed off by another game is said so**: a kit line is
checked on ONE cut of its variant — the mark keeps the variant's fingerprint
(`kit` in `lab/events-review.json`), and a change to its takes, on `/kit` or
on any card, makes every game's check on it stale (unchecked again, its check
icon amber). The games at the foot of a kit card, and on `/kit`, wear a green
ring where every line of theirs playing the variant is checked on its current
cut, a dashed one where some are, an amber one on an older cut — read on
their own route (`/api/kit-checked`) after the icons, which breathe until
they land; the editor
names the games that validated it before a take is touched, and the
selector's menu ticks them. **A change is heard in the game before apply**: a key moved to
another variant, or a variant whose takes were edited on a card, is played by
the line's ▶ and by a loop as it will sound — the page renders the draft
(levelled, its tail, its pitch) into WAV data URIs and hands them to the build
in the frame as one more kit entry, pointing the key at it (`CONFIG.sfx`);
revert gives the key its shipped variant back, and apply is still what
writes. A line checked while it plays such a change is checked on THAT
cut: the page sends the takes it heard (`heard`), the mark keeps their
fingerprint, and it still stands once apply has written them — while a check
given on the old cut reads amber as long as the key plays another one. **The shell is an entry of the picker**, after the template: the end screen
(the score, its stars, its rows), the round's live stars and its end, the meta
layer's coins and gifts are `Sound.ui` calls in `packages/` (`shell.js`,
`levels.js`, `meta.js`), the same in every game and in no `game.js` — listed
once under `shell` (`shellCues` in `scan-events.mjs`), one card per role, with
each line's context and the role's editor, checked once for every game
(`review.shell`); their volumes move for the ear only. **They are FILMED
rather than recorded**, since what they play on is DOM: **Shoot** has the
server play a scenario in the game picked beside it — three live stars, the
third star, the end screen, the coin cascade, the gift boxes, a missed
objective — in a headless Chrome whose screencast films the whole page
(`tools/lab/shoot-shell.mjs`, ~40 s), and every shell line heard gets its clip
under `lab/events-clips/shell/`, looped like any other. REC works there too, in
that game: a `Sound.ui` the shell plays has its frame in the shared
`engine.<hash>.js` / `boot.<hash>.js`, where each shell file is copied whole,
and `/api/offset` says where. A game that plays a shell role itself (grudgeon's
`deny`) gets a card for it among its own cues, checked and applied like any
line. The whole folder opens from the file button and
**hovering a row plays it**, trimmed to the cut length — a clip is chosen by
ear, names say nothing, and picking them one at a time to hear them is not
choosing. That list is not a `<select>`, for the same reason: a native popup is
drawn by the OS and fires nothing over its rows. A clip nothing plays has no beat and therefore
no row; the *never played* pill in the header names it, which is the one thing
a separate list of the pack was for. `tools/lab/scan-events.mjs` reads them back, and each row is fired
**inside that game's own web build** through `window.__WEB__`, so a callout is
reviewed with its real style, its real SKIN and its real sample under it. **The
picker's first entry is the TEMPLATE**, heard in its own web build
(`build.mjs --target=web --lab`, which only the bench asks for); the end
screen's sounds are no longer its clips but the house kit's (`/kit`, below).
The message page's stage is **the build twice, EN above FR**, with everything
but the callout layers hidden — no backdrop, no menu, no round, no world, a
flat ground — and a row fires into both, so a French word that overflows is
seen under the English one that fits; the sound page's single frame runs
off-screen until a row loops. **A word the
game builds is RUN, not stubbed**: `"x" + mult + Lang.t(" streak")` is
evaluated in each frame, so the French comes out of the game's own `Lang.t`,
and the round's locals it needs are inputs under the row, pre-filled from the
source where it can say (a constant table and its keys, an alias of `CONFIG`,
a local assigned just above the call) and guessed from the name otherwise.
Those values are the bench's, kept per game in the browser and never written
back; under them, the row reads back what each language was handed and marks a
French identical to the English. **A line seen or heard is CHECKED** — the
tick of the copy desk — and **check, revert and remove sit in ONE place on
every card**, pinned to the top-right corner of its header: a callout's card
acts on the whole moment (what fires together is checked and removed
together) and, on a moment of several, each callout carries its own trash at
the end of its line to remove it alone, a clip's card on every line that plays it, and a cue line keeps its
own three in the last columns of its grid, right under the card's. The mark lands in
`lab/events-review.json` against the call's `checkId`: its source in its
function, plus, for a cue, the clip it plays (provenance note and size). Edit
the call or re-cut its clip BY HAND and the mark no longer matches, so the line
reads unchecked again — but **an APPLY keeps the marks of the lines it
rewrites** (a volume, a style, the kit variant a key plays): the bench's own
write was made by someone who heard the line, so `serve-events.mjs` pairs each
call with the one that replaced it and moves the mark, and the recorded clip
with it; a line the apply removes takes its mark and its clip away. A clip's card
ticks every line under it at once, *Hide
checked* leaves what is left, and a game turns green in a page's picker once
every line of THAT page is checked — its callouts and notices on one, its
cues on the other.

Every row is editable — the pop's **style** from the motor's twelve, the word,
the anchor, the **file a clip is cut from** and how long the cut is, the volume,
a kit variant's takes — and **APPLY
writes the choice back into `games/<slug>/game.js`**: `tools/lab/apply-events.mjs`
re-reads the source and splices the one argument, so a multi-line call keeps its
shape; a changed file is re-cut with ffmpeg (mono 32 kHz / 64 kbps, a 70 ms
fade) into `ASSETS.sounds`, its provenance comment moves with it, and the game's
patch version moves in the same change. **A notice can be turned into a
callout**: a `Notify.say` row's first dropdown reads `notify`, and picking a
Pop style there fires the row as that `Pop.show` (with an anchor) and makes
apply rewrite the whole call — the word and the sub carried over as the source
writes them, `kind`, `icon`, `key` and `hold` dropped and named in the report.
**And a callout into a notice**: a `Pop.show` row's style dropdown opens on
`notify`, which fires the row as a `Notify.say` of the kind picked beside it
and makes apply rewrite the call the other way — the word moved out of the
options into first place (refused when the callout names none and leans on
its style's word), `kind` written unless it is `info`, `at`, `cls`, `rot` and
`hold` dropped and named.
**And a floating value into a callout**: a `Pop.text` row's first dropdown
reads `text`, and picking a Pop style there fires the row as that `Pop.show`,
anchored by default at the value's own point in the world (`at: { x, y }`,
the source's two expressions) or at a named anchor or the style's spot, and
makes apply rewrite the call — the word carried over as the source writes it,
`color`, `size`, `tier`, `life` and `vy` dropped and named.
**An argument the game builds at runtime
is refused by name, never overwritten**: a word written as `"+" plus the gain` is
previewed with a stand-in, and pasting a stand-in back would break the game, so
the row marks it before the click and the report names it after. Changing a
clip's FILE reaches every beat that plays that key, which is why the swap shows
on all of them, and why they are on the card rather than on each line. A volume
and a cut length are **sliders cut into magnetic segments** of 0.05, so
the round values are the easy ones to reach. The snap is applied on the MOVE and
never on the draw: 43 of the catalogue's 340 volumes and pitches sit off a 0.05
grid (`0.32`, `1.45`), and a slider whose `step` was 0.05 would rewrite them the
moment the row was drawn — a change nobody asked for, in a tool whose job is to
write changes back. Apply is the one way a change leaves the page; what a line
hands back on a click is its own `file:line`.

**Every element carries two icons.** *Revert* puts it back where the source has
it. *Trash* deletes nothing by itself — it MARKS, like every other change here,
so a removal is reviewed next to the rest of the plan, counted in the Apply
badge and taken back with the same revert as a typo. On a callout or a cue line
it removes that statement; on a clip's card it removes the clip from
`ASSETS.sounds` — or the key's `sfx` entry in the manifest, for a key that
plays a role of the house kit — **and every line that plays it**, because a
game calling a clip it no longer ships gets silence rather than an error. The
other way round holds too: **a key whose last line is removed goes with it**,
clip or kit entry, unless the source still names it somewhere else, which the
report says. The statement goes, not
the call: `apply-events.mjs` takes the whole line, and the `if (…)` guard with
it when the guard was only ever there for that call — 259 of the catalogue's 277
calls qualify. Anything else (a line shared with code, a dangling `else`, a
guard that closes a brace) is refused by name, and a `//` comment sitting above
a removed line is left alone and reported, because guessing whether it described
that beat or the block around it is worse than saying so.

**The juice is scanned but not listed.** `Fx.burst/ring/shake/flash/freeze` and
`HUD.punch` are drawn by the frame pipeline, which only turns inside a round, so
a button for them would do nothing; and `Overlay.vignette` and `ScreenFx` are
effects over the frame rather than notifications — they carry no word, so
there is nothing on them to read, re-style or re-word. `scan-events.mjs` prints all of it,
because it is what holds a beat together.

**Both pages put the game's own moment under each event.** A callout or a cue
judged on a flat ground says nothing about whether it lands on the hit it
belongs to, so **REC** turns the stage into the game itself, played: every
`Pop` / `Notify` / `Sound` call is caught at its call site (the stack's line in
the built `game.<hash>.js`, mapped back to the source by `/api/offset`), and an
event with no clip yet keeps **one second of canvas before it and one after**,
encoded as a webm into `lab/events-clips/<slug>/` — **ignored by git**, since
playing again is how they are made again. Each page opens captures for its own
kind (callouts and notices on the message page, cues on the sound page), and
the two share the one folder; whatever else fired in the window rides along. The level picker beside REC starts any level
of the climb, or the endless run, straight into its round — locked ones too,
since the played frame is loaded with the dev force (`?force=1`) and
`__LEVELS__.play(n)` (packages/webshell/levels.js) is what it calls. **Every
card of the sound page says one level its key is heard on** — `Stage N`
beside its count, and a tap on it starts that level in the Rec frame — out of
`lab/events-stages.json`, which the recorder feeds with the level of every cue
it sees fire and **Find stages** fills for the rest: a headless Chrome walks
the levels in order with a blind pilot pressing the play area at random
(`tools/lab/probe-stages.mjs`), keeps the first level each key was heard on and
stops once every key has one; a key it never heard reads *not heard*. **Auto rec** is that
pilot with a camera: beside REC on both pages, it walks the levels in a
headless Chrome — the stages already found first — and films every callout,
notice and cue still without a clip, the whole page as a screencast, so the
clip is `screen` with its HUD and callouts in the picture
(`tools/lab/auto-rec.mjs`, POST `/api/auto-rec`, one game at a time, the rows
filling in as it plays); what the pilot never fires is left for REC. **↻** on a row loops that clip under
the frame — both frames, EN and FR, on the message page — and fires the row,
with its pending edits, at the instant it fired in play, together with
everything else that fired in the window — one chip per line, ×N for a line
that fired several times, and a chip mutes or unmutes it; on the sound page the
OTHER cues of the window start muted, so the loop is heard as the one sound
being judged while its callouts still play to the eye. **REC records the
frame as it is seen** when the browser allows it — this tab, asked for once per
Rec (`getDisplayMedia`) and cropped to the played frame (`CropTarget`), so the
HUD, the callouts, the live star pill and the end screen are in the clip; the
back office's frame carries `allow="display-capture"` for it. Such a clip is
marked `screen`, and its loop fires only its cues, since its callouts are in
the picture. Refused, or in a browser without Region Capture, it records the
canvas alone, as before — and says why on the REC pane itself (`canvas only`,
the reason, and a *Share the screen* button to ask again; the back office has to
be reloaded once for its `display-capture`), and the loop bar marks such a clip
`canvas only`. Where the browser cannot crop (no `CropTarget`, or `cropTo`
refused), the frame is cut out of the tab capture by hand, its box measured in
the top window through the back office's iframe; anything but this tab shared
is refused by name. With the
screen shared, a cue whose clip is the canvas alone is recorded again and the
old clip replaced. `Pop.text` is not drawn while recording, so the
number is never baked into the picture; the DOM (HUD, callouts) and a backdrop
laid under the canvas (`CONFIG.sceneArt`) are not in a clip.
**EN**, on the message page, keeps a
callout's words in English on the French screen: on APPLY,
`tools/lab/keep-english.mjs` writes an entry whose French IS the English into
`web.copy.fr.strings` (the copy desk counts it as translated), parks the old
French in `lab/events-keep-en.json`, and gives it back when the toggle is
undone.

`village.html` is **the village composer** (`make village`), and what it
composes is a game's TITLE SCREEN drawn as a place instead of a list. It is
**two layers**: the painted hub of
`assets/image/master/<slug>-background-home.png`, and the six **houses** cut out
of `<slug>-object-home.png` — a shop, a podium, a globe, a garage, a showroom, a
crowned board — each one the door to a screen the web shell already has. **No
logotype**: the hub IS the picture the title screen sells, and the drawn title
belongs to whatever screen asks for it later.

A house is placed **by the middle of its base**, because that is where it
touches the ground, where its halo goes, what it turns around and what keeps it
on its pad when it is made bigger; the list is **sorted by that point**, so a
house whose feet are lower is drawn in front and nothing has a z-order to set.
Four grips on the selection — move, turn, size, drop — ride inside the rotation
and are sized in screen pixels, so they stay thumb-sized however far the frame
is zoomed out.

Three signals say three different things and never two: the **halo**, an ellipse
lying on the pad in `screen` — the game's accent, or the colour the composer
picked for this house — says THIS IS A DOOR; the **badge** says HOW MANY; the
**animation** says THERE IS SOMETHING TO TAKE, and it is the one that must stay
rare, which is what the NOTIFY preview is for. That last one is **two controls
and not one**, because a building that is alive and a sign that is lit are not
the same statement and a house may make both: the PULSE is its own section and
moves the house (`float`, `breath`, `alert`, `fade`, and `cloud`, which is
weather rather than a signal — it rode under the badge's heading while all four
of them meant "something is waiting", and that heading said a pulse was a
number), the LIGHT sits with the
halo it works and moves nothing else (`blink` on a hard beat, `flicker` like a
failing tube, `random` on one long uneven 7 s cycle every house enters at a
different point of). It was one list picked one at a time, which meant a mill
could be alive or lit and never both, for no reason but the shape of the field.
A light with no halo has nothing to show and the inspector says so rather than
going quiet; `random` is not random (CSS keyframes are deterministic) and the
composer says that too. **The PLANE is not in the inspector, it is the STACK**
— the panel the right column opens on, and the whole composition read as the
order it is painted in: front at the top, grouped by the plane each object
stands on, so the summary of the planes IS the grouping and nothing counts them
twice. A row selects, which is the only way to reach a house standing behind
another, and two arrows move that object a plane without selecting it. It is
one place and not two because a plane only ever means something NEXT TO the
objects that share it: a slider on the selected house would print a number with
nothing to compare it against, which is what it did until this panel existed.
`layer` is a whole number, sorted before the feet and never written as a
`z-index` — the feet answer the order on their own for everything that stands
on the ground, and a cloud's feet are up in the sky. A house's word is the ROLE'S, taken from the shell's own
strings and never typed, like the store card's punchline — and it is previewed
rather than composed, since in the build the names are a row in OPTIONS the
player turns off.

**Every slider is magnetic**, cut into segments at the round values — 10 design
px for a position or a width, 5° for a turn, 0.05 for a ratio, a tenth of a
second for a beat — and the snap runs on the MOVE and never on the draw, so a
village holding numbers off that grid is not rewritten the moment a house is
clicked. **The grid button IS the snap**: it draws exactly what the hand lands
on, and turning it off turns the magnetism off with it. Every group of sliders
is behind a **chevron**, shut, with its values on the header, so the panel reads
as the list of decisions it is. **Every track is notched at the values its
magnet lands on** — a slider that snaps to numbers nothing on it points at is a
slider correcting the hand for no visible reason — and the notches thin up the
1‑2‑5 ladder where a grid would draw too many of them to read. Every colour is
picked in **the page's own picker** and never the OS's: a colour here is judged
by watching it land on the scene, which cannot be done behind a platform dialog
standing over the scene. **That picker opens on a PIPETTE**, because a colour
on a painted hub is taken far more often than it is built out of a saturation
square — the platform's `EyeDropper` where there is one, which samples the
whole SCREEN, and the page's own canvas sampler where there is not (Firefox and
Safari ship none), which samples the SCENE: the hub and the cuts, live under
the pointer, kept on a click and put back on ESCAPE. The label names which of
the two it is, because a tool that is narrower here must not be a tool that
lies.

The page is **DOM and not a canvas**, unlike the store composer: the halo, the
badge and the breath are CSS, so what is tuned there is what ships — the block
marked THE VILLAGE ITSELF is the one that moves into the webshell unchanged. It
places only what the game has ADOPTED, since a cut no manifest names ships
nowhere — and **a spare cut is adopted by clicking it**, which writes the role
into `art.objects` and encodes it, because that decision is made looking at the
picture. **A second palette holds the SHARED cuts** — the clouds, material no
game owns and all thirteen are offered; same click, same `art.objects` line,
and its own list because that is the one thing the picture cannot say. One
palette entry is not a file — **empty**, the box with no
picture in it, for a lamp the hub is already painted with. It writes in two
places and the two mean different things: **Save draft** into
`lab/village-presets.json`, which ships nothing and rebuilds nothing, and **Push** into `web.village` of `games/<slug>/manifest.json`, with
the patch bump and the rebuild that touching a game's sources owes. The segment
at the top says which of the three — manifest, draft, empty — is ON SCREEN, a
source nothing is stored in is disabled rather than silent, and switching asks
before it replaces unsaved work.

`screen-fx.html` is **the full-screen effects template** (*Template screen
FX* in the back office): the motor's `ScreenFx` loaded as it ships
(`packages/shell/screenfx.{js,css}`) and mounted on a 720x1280 stage over a
capture of any game's round. Every preset plays on a click or holds, every
field of it is a knob, a click on the stage moves where the rays and the
lines come from, a switch shows a game that has not adopted the painted frame,
and *Copy settings* is the line to paste into `PRESETS` — what is tuned there
is what every game plays.

`sticker-review.html` is **the sticker review desk** (`make stickers`): every
adopted sticker of every game on one page, to be checked by eye and marked
**Ok** or **Redo** with a note saying what is wrong. The selected cut is shown
at full size on four backdrops — the silhouette among them, which is what the
album draws for a sticker nobody owns and where a crumb stops hiding — beside
the webp that ships, and put back **on the sheet it came from**, found by
matching its pixels: the sheet is dimmed wherever the cut kept nothing, so art
the cut lost reads dark and a neighbour's crumb reads bright. An automatic pass
flags islands, sawn edges and a cut touching its own frame, as a hint and never
a verdict. The marks land in `lab/sticker-review.json`, **the re-cut's work
order**, and a verdict remembers the hash of the cut it was given on, so a
sticker re-cut since comes back as *re-cut* to be checked again. The fix is
`cut-objects.mjs <slug>-object-sticker … --only 7,12`, which rewrites the cuts
it names and leaves the rest of the sheet — and its hand repairs — alone.

`view-frame.html` is **the view frame bench**: the one frame every room of the
place stands in — veil, card, header, the tab bar at the foot and how it shares
the bottom band with options and help, the page change and the entrance — as
six proposals over the five views, in any of the games' palettes. **C · Sheet**
is what ships (packages/webshell/view.css, THE SHEET); the others are the record
of what it beat. Its *Tab bars* view is a second round, on the casual front's
own glass buttons (`front` in the panel): the sheet's bar as
`packages/front-casual/topbar.css` ships it — the page it is on a wide pill,
the others round buttons like the controls beside them — against a RAIL (one
capsule sunk into the bar, every page named, a thumb that slides), the same
rail under the title, and two hints (a dot on a page never opened, the pages
shown once as the room opens). **K · Today + hints is what the casual front
ships**: the pills untouched, the dot kept per game in `Store`
(`czPages:<slug>`) and the hop, both in `packages/front-casual/topbar.js`. Its *No bar* view is a third round, since none of
those bars settled it: five ideas of a page WITHOUT a tab bar, each working
in the frame — **peek** (the pages side by side, the next one showing at the
edge with its pictogram and its name), **stack** (every page a sheet under ONE header — pictogram, name, figure —
the others showing that header as a 56 px strip behind the open one, whose
own header is the title; a tap brings a header down over the pile while the
one it replaces goes back up among the strips),
**headline** (the pages' names as the header, the next one cut by the edge),
**book** (a corner lifted over the next page, the leaf turning around its
binding) and **wheel** (a dial sunk into the bottom edge, which turns).
Its *Full screen* view is a fourth round, on the frame itself: no
sheet, the content from the band to the foot, the page's name as the title in
the bottom-left corner the controls leave empty, the pages dragged side by
side, and one shortcut a frame — **menu** (a tap on the title unfolds the list
of pages), **scroll** (every page in one scroll, the title following the part
passing by, an index of pictograms on the edge), **drum** (every name at the
foot, the one tapped coming down into the title's place), **flip** (the corner
is one button that flips to the next page, which it names) and **overview** (a
tap on the title pulls back to every page as miniatures); in the Single view
the arrows and the digits are a keyboard's shortcuts.
Nothing of these rounds is ported. `?still=1` holds the opening for a shot,
and any setting of the panel can be passed in the query.

`notify.html` is **the notification catalogue**, and it is where the look of
`Notify` was chosen: seven styles (pill, card, ribbon, plate, stamp, glass,
chip), five slots, four ways a crowd behaves (stack, replace, queue, merge),
the entries, the exits — `fly` into the wallet chip among them — and the
timings, all tried on a 720×1280 frame in any of the games' palettes and faces,
over a live round, the village, the map and a card, with the repo's real
messages. **`D · Chip` is what ships**; the other presets are the record of
what it beat. A new look is tried there first and copied into the NOTIFY block
of `packages/shell/motor.css` by hand — *Copy settings* is the panel's state as
JSON, which a CSS copy does not carry.

`modal.html` is **the card catalogue**, and it is where the ONE card component
every game opens was chosen. The structure is fixed — the cross on the
top-right corner, a tag on the top-left one, an eyebrow, a title measured to
one line, the content and a tap line, the tag and the eyebrow optional, the
tap line only for a card whose tap does something else than close (it then
replaces the cross) — and what was tried is the
skin (seven materials), the presentation (center, header, band, tab, ribbon),
where the tag sits and how the card moves. **All seven** puts the real cards
side by side in one look — options, the daily road, the three boxes, a
sticker's detail, a new sticker, the ad, the enemy camp — because a look is
judged on its coherence, in any of the fifteen palettes and both languages.
`#view=gallery&preset=0&game=vipera` opens a state without the panel. **Preset
`A · Chosen` is what ships** — bevel with a 1 px rim over a 70 % fill,
centred, accent title, corner pill, shimmering tap line, pop — as the CARD block of `packages/shell/motor.css`
(the cross was added to it since, with the motor's `Cross` helper for a game's own cards; the lab page still shows the tap-line cards it was chosen with),
which is the motor's so a game's own sheets wear it too (`games/stratideck`'s
camp and army lists over a round); `packages/webshell/view.js` builds the slots
and `view.css` only places the card. The other presets are the record of what
it beat.

`end-screen.html` is **the end screen bench**: the web build's score screen
replayed as a list of BEATS — the outro, the title, the character, the score,
the stars, the rows, the coins line and its cascade, the gift boxes, the offer,
the way out — each one placed after or with the beat above it, with its delay,
its duration and its entrance, over a timeline that prints when the way out
lands and when everything has settled. Beside it the layout (anchor, stack
order, the stars, the rows as plates, grid, chips or a receipt, the character,
a card behind the column) and one effect per moment of the screen, out of
eighteen. **Preset `G · Chosen` is what ships** — the `BEATS` list of
shell.js `EndScreen`, the levels.js outro and the meta layer's beats: every
pop on one 500 ms grid, the empty stars popping too so the row lasts the same
whatever the score, the character behind the column, the rows as a receipt,
and on a first perfect round the boxes at once and the way out landing with
the prize. `A · Current` is the screen it replaced, timed as it was; the
others are the record of what was tried. **Its `Front` switch dresses the
same beats as the casual front's end screen** — `mobile-end-screen.html`'s A ·
Ribbon card as `packages/front-casual/end.{js,css}` ships it, its button and
top bar the mobile kit's in any of its looks (Night is triverse's) — and
`H · Casual` is G's sequence on it; the front re-dresses the motor's nodes
and never re-times them, so one sequence drives both. Nothing ships from the
page itself: a change is ported by hand, and *Copy settings* is the JSON of
the panel.

`button.html` is **the button lab**: one look for EVERY control of a build,
judged on the build itself. **The board** is one style on four screens side by
side — the home (top bar, doors, Play), the shop (a sheet, its purchases, its
round controls), the cards (options and leave, over a round's foot bar) and
the components held still (the button's five states, three sizes, the bets,
danger, the switch, the icon, the cross and the codex's round controls, the
ad, the purchase, the casual front's way out, a sheet's tabs). **A screen is
not a mock**: it is an iframe on the stylesheets a web build ships, in the
build's order (the motor, the game's `skin.css`, `packages/webshell/`,
`packages/front-casual/`), under the markup a build draws, read off a build
and trimmed. **A style is a PATCH**: `Production` is the frame as it is — the
motor's ONE MATERIAL (`--kb-*`, the BUTTON block of
`packages/shell/motor.css`: the jelly chosen since in `mobile-button.html`,
below) — and each of the ten others is one generated stylesheet appended
after the build's own in the frame, so what is judged is exactly a change to
what ships. **A style reaches everything by construction**: `CTL` in the page
is the list of every control of the build (its selector, the part of it that
is painted, its height, neutral or primary), a style is a handful of values (a
fill, an edge, a shadow and an ink for each of the two, off, the press, the
price end, the switch), and `patch()` writes them over the whole list — a
control is in the list or it is styled by none. The height is the unit, so a
34 px "+" and the 216 px Play are one object at two scales. **The ten are ten
structures, coloured by the SKIN, and built to cost a phone nothing** — no
backdrop blur, no filter, depth out of gradients and zero-blur shadows, each
entry saying what it costs: Candy (a glossy block on a lip), Cartoon (a dark
outline, a bevel, a stroked ink), Flat (one solid pill), Clay (puffy pastel,
the one soft shadow), Pixel (square, notched, two flat bands), Blade (a
parallelogram, italic), HUD (two cut corners in a line of light), Royal (a
jewel in a gold rim), Stitch (felt with a dashed seam) and Metal (brushed
steel, enamel in a frame). *All styles* shows one sample each, the arrow keys
step through them, `production's blur` draws the glass as a phone does, and
*Copy CSS* hands the patch over. The patch is a lab's licence (`!important`
over selectors of no weight): **porting a style is rewriting the `--kb-*`
chain and the BUTTON block with its values**, with `kit.css` and
`topbar.css`, which read them — never pasting the patch. Open it
through `make lab`: over `file://` the held hover and pressed states are only
live; see
[docs/ENGINE.md](docs/ENGINE.md#the-button--one-component-and-a-skin-never-restyles-it).

`mobile-button.html` is **the list of buttons**: not which look (that is
`button.html`'s question) but WHICH BUTTONS EXIST — the closed list a game, the
shell and a front pick from, each shown as what it is and no more. **Nine
kinds**: `buttonIcon` (a pictogram alone — the whole set, since the set is its
content), `buttonText` (a word, with or without a pictogram: the one to press
and the other answers), `buttonLevel` (the round one that carries the player's
level, the xp a ring inside its face), `buttonConsumable` (what the top bar counts and
sells: a piece, a figure, a "+"), `buttonBoolean` (on or off), `buttonNotify`
(a button wearing a notification), `buttonBuy` (a word and its price as its
right end), `buttonAd` (the film glyph, what it pays, the reward) and
`buttonStep` (the small "+" and "−" that hang on the corner of what they add
to or take from: the barracks' slots). **Every
button of the page is live**, so hover and click are tried with the pointer
and drawn nowhere; **disabled, danger and highlight are ONE example each**, in
a last section that names the kinds that may wear them — a level and a
consumable are never disabled and never a danger. ONE size a kind. The look is
one material derived from ONE colour a button (`--base`, through
`color-mix()`), so a state is that colour changed and nothing else rewritten;
`colours` is the kits' code by meaning (go, neutral, pay, ad, danger, off) or
the game's own colour for "go" (its CTA, or the primary `p` the kit's table
names for a game whose CTA is a red, which reads as danger: blight's violet,
gearball's cyan), and `highlight` is a ring, a glint, a breath, a hop or a
beacon. **`theme` is what that material is made of** — the kit's
own gloss, candy, a bubble, a bar of soap, jelly, wood, iron, stone or cut
paper: a theme is VALUES written over the kit's (what the colour is mixed
with, the three layers of the face, the frame, the lip, the corners, the ink,
how it answers a press, the light it lays over what the button holds — jelly's
streak and glint pass over the pictogram and the door's picture) and no rule
of its own, so the eight kinds and the
three states wear it by construction and the colour still says what the
button does. **The pictograms come in three sets** (`icons`): the
stroked ones the shell draws today, and two PAINTED sets of the same sixteen
(play, pause, replay, next, home, map, menu, settings, help, guide, sound,
mute, shop, close, check, lock) — `white`, one cream enamel that sits on any
button colour, and `colour`, each a small object in its own colours, which
stands on a neutral button. A painted set is one generated sheet,
`lab/mobile-button/sheet-<style>.png` (its prompt is kept beside it,
`sheet-<style>.prompt.txt`), cut by its 4x4 grid into
`icon-<style>-<name>.webp` by `node lab/mobile-button/cut-icons.mjs`. No blur
and no backdrop: gradients, shadows of no blur, and nothing animated but a
transform or an opacity. It loads `lab/mobile-kit.js` for its table of games
and pictograms only. **`Jelly`, the game's colours, the white painted icons,
round and ring is what ships**: the BUTTON block of
`packages/shell/motor.css` (one colour in, `--kb-base`, the material out,
`--kb-*`), which the shell's controls and the casual front (`.cz-mt-jelly`)
read, with the painted pictograms published by
`node tools/lab/button-art.mjs` to `assets/image/shell/btn-<role>.webp`; the
other themes are the record of what it beat. A change is ported by hand: see
[docs/ENGINE.md](docs/ENGINE.md#the-button--one-component-and-a-skin-never-restyles-it).
`#game=pawko&lang=en&theme=wood&colours=game&icons=white&hot=glint` opens a
state.

`button-fit.html` is **the button's fit**: whether that material sits with
each game's own HUD, tried on the games themselves, several at once. A frame
is a game's real web build, playing — the events bench's (`/events/build/`),
so the page needs `make lab` — driven to one screen (home, a round frozen
under two notices, the leave card, the options, the shop, the end screen)
through the handles a build publishes. **A variant is a patch of VALUES over
the `--kb-*` chain**, appended in each frame, which is what porting it would
write into the BUTTON block: `Production` (the jelly), `A · Smoked` (the
jelly, its neutral the HUD's plate), `B · Plate` (that plate and a matte
finish: no streak, no glint, no wobble; the size, the lip, the frame and the
game's colour for the one to press are kept) and `C · Clear` (B on a clear
pane). **The plate has two sources**: the house's near-black, or the game's
own HUD pill, read off the frame (its fill, its line, its ink), so a game
whose HUD is light gets light buttons with a dark ink; a notice may stand on
the same plate. Nothing of it is ported: *Copy CSS* is the patch.
`#variant=2&screen=round&games=vipera,grudgeon` opens a state.

`mobile-theme.html` is **the interface theme**: ONE material for everything
a game shows around its round, where each surface was chosen on a bench of
its own (the button in `mobile-button.html`, the card in `modal.html`, the
notice in `notify.html`, the sheet in `view-frame.html`). A theme is nine
PARTS, which the panel switches one by one — the action buttons of every
view, the top bar, the foot bar of the Game screen, the readouts (the score
pills of the HUD and every count that is read and never pressed), the menu's
buttons, the titles, the cards, the sheets (the shop, the album, the tower,
the ranking) and the notices — and a part switched off is the build as it
ships. **A theme names the games it is meant for** (`games`), and picking it brings
the first of them on screen: `Jelly` is gelatile's, validated on it screen by
screen before a second one was written; `Space` is for triverse, orbinity and
chainring; and nine more cover the other games, one world each — `Neon`
(arcider, echomaze, spinshock), `Lava` (bouncetry, marshmelt), `Horror`
(grudgeon), `Hex` (blight, parrynormal), `Paper` (foldiers, bridgessa),
`Wood` (stratideck), `Forest` (vipera, holepocalypse), `Casino` (slipdeck,
pawko) and `Brass` (gearball, radiam).
The stage is the game's real web build
(`/events/build/`, so the page needs `make lab`) on twenty-five screens, picked
by family (the six, views, cards, rewards, sheets), since a theme is judged on whether
the screens are one interface. **A theme is a patch**: tokens (`--th-*`: three
colours the GAME names — a plate's tint, its paper, its ink — and what the
theme derives from them) and one block of rules a part, appended in each
frame. Jelly tells three things apart: a BUTTON is jelly pressed onto a lip,
round and coloured, its ink white on a stroke; a PLATE (a card, a sheet) is
the same jelly, pale, in the game's tint, with no lip; a READOUT (a score
pill, a count of stars or keys, a stock, a notice) is never jelly — a flat
tag of paper, square-cornered, sunk, in a plain dark ink. **A plate re-inks
what it holds**: the shell's cards and sheets were written for a dark plate,
so a light one names `--text`, `--muted`, `--panel-line` and the kinds
(`--accent`, `--gold`, `--good`, `--danger`) again where it starts, and
turns every dark row, tile and track into a well or a hollow of its own.
*The ink check* reads the frames for what is left — a text under 3:1 against
its ground, a dark block in a plate — and outlines it in the frame; a hint,
since a picture and a canvas are not read, and a dark block is only looked
for in a theme whose plate is light. *Check the buttons* reads them for
a button its container cuts: its lip at rest, or a bounce with no room to
play (the build keeps `--kb-room` around a button in every scroller and fits
the wobble to the room it finds; docs/ENGINE.md, the button). **What a canvas paints has no rule
to patch**: the sticker machine's painter (`album.js`, `draw`) writes its own
near-blacks, so a theme names what each becomes (`paint`) and the page swaps
them in the frame as they are set; a port hands the painter those colours.
**Space is an instrument panel lit against the dark**, and where Jelly renames
two colours it rewrites the button's MATERIAL: the leaves of the motor's chain
(`--kb-body`, `--kb-bd`, `--kb-rim`, `--kb-gloss`, `--kb-sh`…), one block a
part, so every control of the shell and of the front follows by construction.
A button is a lit capsule (a dark body holding a little of its role's colour,
a double line, a halo of two flat rings, no wobble: pressed, its halo widens);
a plate is a window on the void (a tile of stars, one line, and on two
opposite corners a bracket that is that line's twin drawn inside it, so it
turns where the corner turns) whose rows and tiles are panels; a readout
keeps the button's round shape and none of its light: flat, dark, a hairline,
no halo, and ONE lit edge, its left end. It names no colour:
the accent and the "go" are the game's SKIN's. **The nine others are VALUES
handed to one factory**, `dark(T)`: a shape (the build has no radius token,
so the lab forces it over a table of selectors; a port wants one), a material
on those same leaves, a plate, a mark laid on the plate, a title, a readout
and a notice — so another theme is a table and no new rule. Neon is square
panes of light with a twin off its register, Lava molten rock in a black
crust, Horror lacquer tablets in red and gold, Hex a flask full of potion with still bubbles under
dark glass, Wood painted planks in a nailed frame, Forest matte leaves (two
corners cut, a midrib), Casino a velvet cushion framed in gold on felt (a wine velvet, never a grey, one rounded corner for every control), Brass banded
cylinders with rivets and gauges; Paper, whose plate is light, is cut card
lifted off the table (folded, grained, its words printed in ink rather than outlined, laid a little crooked) and stands on Jelly's re-inked parts. In every one a
readout keeps the buttons' shape family and loses their relief, and a mark
laid on a plate (a band, a seam, studs) is the plate's `::before`, never a
layer of its background, which the ink check reads as the ground. Each
theme's knobs are kept apart in the panel's state. The round's two side readouts keep ONE size in every theme (`SIDE`: 176 by 98 px, the room a five-figure Orbitron score leaves either side, the label wrapping to a second line rather than shrinking), so a figure counting down never makes the HUD breathe or run into the score. A game whose score never reaches five figures takes the room its own score leaves (`SIDE_W`: arcider, 200 px, labels untracked). The level button's xp ring follows the button it is cut into: a ring in a round one, a frame with the same corners in an angular one (Neon). In an angular theme no control stays a disc: the home's Play (its pulse then grows evenly, clear of the labels), the tower's round controls, the top bar's "+", the switches and their bead, a card's scroll chevron. **All eleven SHIP, and the lab is their source**
(since 2026-12-07, every one validated by the user): `node tools/lab/export-themes.mjs`
reads every theme back off the page at its own defaults, every part on, into
`packages/themes/` — `<key>.css`, the patch as the lab lays it over a frame,
and `themes.json`, whether its controls wobble, the colours the sticker
machine's painter takes per game and a game's own lines (`SIDE_W`) — GENERATED
and committed like `assets/guide/`, never edited by hand (`node tools/update.mjs` exports them first and checks them last). A game wears one with `"web": { "theme": "<key>" }`
in its manifest, on the web targets only (a playable keeps the motor's look):
the builder links the patch LAST, after the front's stylesheet
(`theme-<key>.<hash>.css`, `id="th-ship"`, in the split build; the tail of the
one `<style>` in a single file) and injects `CONFIG.theme` —
`{ key, still, paint }`, where `still` turns the jelly's wobble off
(`packages/shell/shell.js`, Jelly) and `paint` re-inks the sticker machine
(`packages/webshell/album.js`, `pc`) (`tools/build/build.mjs`, THE THEMES).
**Production** in the panel is the build as it ships, its theme included;
any other theme puts the shipped one aside in the frame before laying its
own, so a change is tried, then exported. The patch keeps the lab's licence
(`!important`, `#frame` selectors): a theme is retuned in the lab and
re-exported, never patched in `packages/themes/`.
`#theme=space&game=orbinity&screens=round,shop&lang=en&off=hud,card` opens a
state.

`sound-kit.html` is **the house sound kit** (`make events` → `/kit`): what the
SHELL sounds like in every game — the end screen, the menu, the map, the album,
the shop, the daily road, the barracks — as fourteen ROLES (`tap`, `open`,
`close`, `deny`, `tick`, `coin`, `score`, `star`, `gain`, `buy`, `draw`,
`reward`, `win`, `fail`), one to three takes each, cut out of the library.
**A role is what a moment means, never a file**: the shell calls
`Sound.ui(role)`, and changing what `reward` sounds like is one Save, for
thirteen games at once. The page pre-searches the library for the selected
role, plays every candidate LEVELLED as it will ship, takes the cut by its
grips on the waveform — and how it ENDS, cut, faded out or dropping an octave
as it fades (`tail`), for a take cut in the middle of its sound — and plays the role the way the shell does — the stars as a
ladder, the coins as a cascade, the rest five times over to hear the takes. A
take carries its own **pitch** (`rate`, 0.5 to 2, baked into the cut file), and
nothing is detuned at random any more — the old `jitter` made a line's pitch
impossible to judge, and a sound that should sound different is another
variant. The same editor opens on a key's card in the events bench (`/sound`).
Save writes `assets/audio/kit/kit.json`, and
`tools/lab/cut-kit.mjs` re-cuts every take into `assets/audio/kit/<role>-<n>.mp3`,
levelled to one loudness (committed, like `assets/image/shell/`; the build
never runs ffmpeg). A second group of roles is GAMEPLAY (`pickup`, `bonus`,
`combo`, `power`, `malus`, `crash`, `move`, `launch`, `hit`, `bounce`, `burst`,
`toggle`, `card`, `miss`, `warn`, `world`, `goal`, `defeat`), and since a crash in one game is
not a crash in another, each holds named VARIANTS (`crash/explosion`,
`crash/glass`) where a shell role holds one, `default`. A game maps a key to
ONE variant from its `manifest.json` — `"sfx": { "crash": "crash/explosion" }`,
written by the kit selector on the key's clip card in `make events` — so the
game's code keeps `Sound.clip("crash")`, its clip leaves `ASSETS.sounds`, and
the kit page says which game plays each variant and will not rename or drop
one a game plays. **The takes inside a variant are interchangeable** — the
engine alternates them so a sound heard twenty times does not repeat — and
never a choice: a different sound is a different variant. **Every key of every
game is mapped to a role** — each variant cut to the file and length its clip
had, and a sound built by hand rather than cut (echomaze's echo train,
`pickup/echotrain`) enters the library as its own file first; the events
bench's header counts what is still *without a role*.
**Every role says who calls it**, as tags under its name — the shell's files
that call it by name (`album`, `barracks`, `every card & view`…) and the icon
of a game whose own code calls `Sound.ui`, read off the source (`roleCalls` in
`tools/lab/cut-kit.mjs`); nothing calling it reads `unused`. **A role is added
from the page**: the + on a group's heading asks its name and one line of what
it means, the + on a gameplay role's heading adds a variant, and either starts
empty until one to three files of the library are clicked into it. **Hovering
a role or a variant in the list plays one shot of it.** **Delete role** and
**Delete variant** take one out unless a source calls it by name or a game has
CHECKED a line playing it on the events bench; the button says which, and the
server refuses the same on Save. A game that maps a key to it unchecked goes
**silent**: its key moves to `"empty"` (`"sfx": { "crash": "empty" }`), which
plays nothing, builds, is counted *without a role* on the events bench and
listed under *Silent* at the foot of the kit — Change sound on its card gives
it a variant again. **Rename role**, **Rename** (a variant) and **Move to…**
(a variant filed under another role, renamed on the way with `role/name`; a
role's last variant moved takes the role with it) are refused only by a call
by name: every manifest mapping it follows the new name on Save, its
patch version moved, and the checked marks of its lines move with it
(`remapManifests` in `tools/lab/cut-kit.mjs`).

`sound-library.html` is **the sfx library, by ear** (`make events` →
`http://localhost:8092/library`): every file of `assets/audio/sfx/` on one
page, grouped by the CATEGORY its name starts with, with its length, whether it
is mono, its pack and which game already cuts a clip from it (`chainring.hit`);
a search box, the categories, the packs and the length as facets — ONE
category at a time, and hovering one plays the first file it would list, while
the packs and the length stay folded; hover plays, click copies the name. The library is ~1310 files, **all free of rights** —
CC0 1.0, or the public domain with its reason written in `sources.tsv` (the
author's dedication, a US federal work, an expired term) — out of eight Kenney
packs, some ninety OpenGameArt pages, BigSoundBank, Wikimedia Commons, the US
National Park Service and two instrument sample banks, because the repository is public and the raw files are in it: a licence
that allows a sound in a game but forbids handing out the file (ZapSplat's,
removed on 2026-10-04, Sonniss, Pixabay) or asks for a credit cannot be in this
folder. **Every file is named
`<category>-<descriptor>-<NN>.<ext>`**: `impact-metal-heavy-01.ogg`,
`gem-pickup-01.ogg`, `creature-cute-03.ogg`, the category first
because it is what a list groups by, the vendor's word order and marketing words
gone. `assets/audio/sfx/sources.tsv` keeps each file's pack, licence and
original name, `LICENSES.md` beside it says what the packs are, and
`node tools/lab/index-sfx.mjs` (`make sfx`) reads the folder back into
`index.json` — durations, channels, categories, packs — which is what the
bench's file menu (grouped by category since) and this page read; `--list <terms>` is the same list as text, for a hand or a model that wants a metal
impact under 0.3 s without opening a browser. A provenance comment writes the
file's name without its extension and nothing else, and the source format does
not matter: `apply-events` re-cuts every clip through ffmpeg, so an ogg source
ships as the same mono 32 kHz mp3 an mp3 source does. `tools/lab/rename-sfx.mjs`
is the one-shot that did the naming and rewrote every game's provenance comment
with it; it is a record, like `extract.mjs`, and a new pack is named to the
scheme by hand and declared in `sources.tsv` (see `LICENSES.md`).

`game-text.html` is **the copy desk**: every word a game shows a player, in one
list, split into an EN section and an FR one. A game's copy is written where it
is used, which is the right place to write it and the wrong place to proofread
it — the intro sentence lives in three files, a HUD label is the second argument
of a call nine hundred lines down, and the French half of it all is in a manifest
nobody opens while writing gameplay, which is how a game ends up saying "Length" in
one corner and BODY in another. So `tools/lab/scan-text.mjs` reads all four
sources back and groups the result by the SCREEN a player reads it on — the
listing, the title screen, the help card, the shell, the HUD, the round, the
end screen, the level objective — plus, for a game that declares `web.army`,
the barracks' own screens, the officers (grade and object names, trades, the
lore on every card), the missions (briefing, success and failure reports) and
the camp events. It opens on no game: the picker is the manifests alone, and a
game is parsed when it is picked, French first. **Every row says where it is
read** — the function the call sits in and its line of source, and for a
dictionary entry every call that writes its English (or the table it is
defined in; an entry nothing writes is marked *no use found*). **Every row
is filed in ONE CATEGORY and a SUB of it** — a coloured pill,
`category · sub` (plus the field for game content), out of ten categories
fixed with the user (`SURFACES` in `tools/lab/scan-text.mjs`): *Website &
stores* (site card, store page, store image, dev gallery), *Help card*
(title, sentence, demo, rules), *Button / menu*, *Play screen* (HUD, board —
words the game paints with `fillText` —, info card, panel), *Callout* (word,
sub line, floating value), *Notification* (event, refusal — a notice the code
turns the player back on —, sub line), *Help guide* (chapter, page title,
page text, table, live example), *Game content* (character, object / power,
card, biome / band, rank, each with its field: name, description, lore,
status, intent…), *Adventure* (barracks, mission, event) and *End &
objectives* (end title, stat row, objective). It is read off the manifest
path, the call the literal reaches (the game's own wrapper around it
included), the table or function that holds it (`TABLE_TOPIC`, `FN_TOPIC`)
and the field it fills; a text the game reads in several places (a monster's
one description, on its guide page and its card) is *Game content*, its uses
saying where. **Nothing is filed by default**: a line the scanner cannot
place reads *Unsorted* and raises a warning, and the fix is a line in
`DECLARED` (`slug:TABLE` or `slug:function` → its kind), never a wider guess.
A dictionary entry wears one pill per place its English reaches; the picker
keeps one category or one sub. **A row read and
signed off is CHECKED** — it turns green, and the mark lands in
`lab/text-review.json` with the text it was given on, so a string edited since
reads as unchecked again; *Hide checked* leaves what is left to read, and a
pending edit is amber. **A mark travels**: the same row reading the same words
in another game is checked (or unchecked) there too; an applied edit is
checked by its apply; and a game whose every row is checked, with nothing
untranslated and nothing to update, turns green in the picker. **A French
edit applied rewrites its English on the same APPLY**: every English it
translates is adapted to the new French by `tools/lab/translate-en.mjs` (the
local `claude -p`, no key in the repo) and written back — a dictionary key
moving with the English the game writes — and lands UNCHECKED, since a machine
wrote it. When the translator cannot be reached, the edit opens a TO UPDATE
action on that English instead (`lab/text-todo.json`), closed by checking that
English or changing it. **The English of a TABLE is a row too**: a guide
page, a card, a power or a hero written in a table or handed to the game's
own helper (`guidePage(id, "Plated", …)`) reaches `Lang.t` through a
variable, and its literal is listed as a *Table entry* — without it that
English could not be read, and a French edit never reached it. **An English
edit moves its dictionary key** (`apply-text.mjs`), whoever made it, and the
French mark follows the key. How the copy itself is written — guide pages,
cards, lore, missions — is the `write-copy` skill, with vipera's guide as the
reference. **A
dictionary entry marked *no use found* is proposed for removal** as soon as
the game is read, and APPLY takes it out of the manifest. Every row has an
edit field and **APPLY writes it back**
(`tools/lab/apply-text.mjs`) into whichever of `manifest.json`,
`games/<slug>/game.js` and `games/<slug>/page.html` holds it, then rebuilds the
game and both catalogues, so a proofreading pass leaves a tree that still passes
`node tools/update.mjs`. Three rules make a row honest, and they are why this is
not a find-and-replace: **one row is every site** — "Length" written at three
call sites is ONE row and applying it writes all three, which is the bug the
page exists to prevent — and the same English written by two KINDS of call (a
callout and a refusal, a table and a ternary) is one row too, tagged
**shared**, since both read the one French its key holds (`mergeShared`); **a mirror is not a second string** — `#intro-title` and
`#intro-tagline` are rewritten from `CONFIG` at boot, so they ride on the CONFIG
row and are written with it rather than being offered on their own; and **a
fragment keeps its expression** — `st === 3 ? "Apex viper!" : CONFIG.copy.gameOver`
is two pieces of copy, so the unit is the string LITERAL and not the argument,
with the expression printed under it and spliced around untouched. The motor's
own menu strings (PLAY, OPTIONS, LEAVE?) are not listed: they belong to the
thirteen equally, and a game that wants its own wording writes it under
`web.copy`, which IS listed. The army layer's `STRINGS` is the one shared table
that is — a single game shows it — and a row there writes
`packages/webshell/army.js`. `node tools/lab/scan-text.mjs <slug>` is the same
list as text, no browser.

The events bench, the copy desk, the village composer and the sticker review
desk are the other lab pages with a server of their own (`make events`,
`make text`, `make village`, `make stickers`), for the same two reasons as the
store composer plus one more: they write.

`play-listings.html` is **the Google Play listing desk** (`make listings`,
`tools/lab/serve-play.mjs`): every game's Play form, one page a game in the
order the console asks — create the app, upload the bundle, app content, store
listing, graphics, settings, release — every field with a Copy button and its
length against Play's limit, every picture beside the file to upload with a Copy image button (as PNG, served over http only) and the screenshots three to a row, what is
missing in red, and an index of the state of all of them. The pages are
`tools/publish/store-meta.mjs --all --play --html`, run again on every visit,
so they read the manifests and the files as they are now; it writes nothing but
`dist/meta/`. **`make play GAME=<slug>` sends that same listing through the Play
Developer API** (`tools/publish/play-push.mjs`): the EN and FR text, the
icon, the feature graphic and the screenshots, and with `BUNDLE=1` the signed
`.aab` on the internal track — one edit per game, validated by Play and
committed, or only validated with `DRY=1`. Its credentials are a service
account key outside the repo (`~/.newrare/play-service-account.json`), invited
in the Play Console; creating the app, the App content declarations, the
category and the production release stay in the console.

**`make lab` puts all of them on one port, behind a back office**
(`tools/lab/serve-lab.mjs`, `http://localhost:8095/`). `lab/index.html` lists
every page of `lab/`, read off the pages themselves (the `<title>` and the
headline of the header comment, so a new page is listed with nothing to
register), filed in three groups the page declares with
`<meta name="lab-group">` — **BACKOFFICE** (what a game is built and checked
with), **FRONT** (a look tried before it moves into the motor or a SKIN) and
**TESTS** (a mechanic tried outside the motor) — and tagged with the one
game it is about by `<meta name="lab-game">`; a fourth group, **PROTOTYPE**,
lists every page of `prototype/`, named by its file and filed by its folder
unless it declares a group — the same two metas are the one ceremony a
prototype carries, and one about no game is tagged `none`. A tool whose page
is a checklist — the five *Game list* pages — names its tick with
`<meta name="lab-done" content="api/done">`, and its entry goes green once
every item of every game is checked (`{ checked, total, done }`). **The ⋮ of an
entry edits those declarations without opening the file** — its name, its
section, its tag — and writes them back into the page itself
(`/api/labs/edit`): a lab page's name is the end of its `<title>`, a
prototype's a `<meta name="lab-name">`, since three prototypes share one
title; a value equal to the default takes its meta out. It opens each one in a frame
beside the list; the hash is the
location, so a reload comes back to the same page. The four tools with a server
are **proxied under a prefix** — `/events/` (and `/events/library`, `/events/pop`), `/text/`,
`/store/`, `/village/`, `/stickers/`, `/play/` — each one the same script its own target runs, started
in **its own process** the first time it is opened: a tool's scan is
synchronous CPU (the copy desk's was ~18 s before it went per game), and in a
shared process it froze every other tool.
That prefix is why a page served by a tool **addresses it with relative urls**
(`api/games`, never `/api/games`) — a new tool page must too. Every other page
is served as a file under `/lab/` (a prototype under `/prototype/`), with
`assets/`, `games/` and `packages/` read-only beside it, which is what its `../` paths already reach. All of these
servers sit on `tools/lib/serve.mjs`: they bind `127.0.0.1`, answer only a
`Host` naming this machine, and a new lab server starts from it rather than
from `createServer`.

`pawko-cards.html` is **pawko's card style catalogue**, in its second round:
nine looks for the full-size card (the round's big card, the collection) on a
NEW structure that clips nothing — the object may rise out of the top, the tag
hang off a corner, the name banner run wider than the card — with the rarity
WRITTEN on every card (silver, emerald, gold, rainbow epic) and escalating
(wings, a crown, a foil). Jewel is the one kept from the first round. Each
look is a `<style data-style>` block scoped `.pk-card.s-<key>`, one card in
every style or one style on every card, FR/EN, locked cards, three grounds;
COPY CSS hands over a block. The PATCH won it, and ships: `cardNode` builds
the page's structure and `RARITY` took the new ladder.

`pawko-patch.html` is **the composer of the look that round picked**, the
embroidered PATCH: every measure of it is a knob — the badge's corner, size,
overhang and angle, the edge the rarity's price tag hangs from, how far along
it, its string and its angle, the name label's width, height, ends and angle,
the sizes of the name, the kind, the rarity and the description (sewn on the
card in thread, or on a label of its own under it), the object, the count and
every colour. The rules (`#patch-rules`) read custom properties only, the
panel writes them into `#patch-vars`, and **COPY CSS is both blocks**;
COPY SETTINGS is the panel's JSON, which carries the corner and the edge that
a CSS copy only holds as positions, and the kind and rarity colours, which are
the game's data. `#preset=<name>` opens a preset. **What ships is its COPY
CSS**, pasted as the PATCH CARD block of `games/pawko/skin.css`; a retune is
a new paste over that block, and a change of colour is `KINDS` / `RARITY` in
`game.js`. The description is sewn on the card, so pawko's `codex.info`
carries no `text` and the codex writes no lore under it.

`chainring-rings.html` is **chainring's ring design catalogue**: fifteen
STRUCTURES a ring can be — a sprocket, a chain, a hexagon, an orbit, a crystal,
plasma… — each in a small arena dressed with a biome's own kaleidoscope, ball
and palette, with the four kinds (rewind, sticky, dark, gap) laid over every
one of them, because a design made of beads or of gaps fights the kind marked
that way. Gallery shows every design on one biome and a click gives it to that
biome; Pairing shows the five biomes side by side, which is the comparison the
choice is made on; Copy pairing hands it over as JSON. What ships is tube,
sprocket, chain, crown and ribbon, Neon to Nova — `ring` on each biome of
`games/chainring/game.js`, its `DESIGN` table a port of this page's.

`combo.html` is **the combo counter catalogue**: ten ways to draw the one
instrument of a rhythm round — a chain that must not break — each a different
IDEA of growth and of loss rather than a recolour: Neon (what chainring
ships), Blaze (the figure burns, then goes to ash), Voltage (lightning, then a
short circuit), Marquee (a flip counter under chasing bulbs, which falls off
its hinge), Comic (an impact balloon, slashed in two), Crystal (a spike a
hit, cracked then broken), Tank (a figure of glass filling toward the bonus,
which leaks dry), Equaliser (a wall of LED bars, the record stopping), Comet
(a tail and echoes, a stall) and Arcade (pixel digits, falling to sand). Every
style answers the same four moments — the rest at each of the six tiers (x0,
x5, x10, x15, x20, x30), a hit, a tier reached, the break — so they compare:
*All styles* plays the ten off one chain, *One style* stands the pick in a
mock of the round. Space or a click hits, B breaks, A plays on the beat. All
canvas and no shadowBlur, so a style that wins is a port into
`games/chainring/game.js` (THE COMBO COUNTER) rather than a rewrite; each card
says what the port would cost. **A counter is composed, not only picked**: the
panel's *Compose* section pairs any style's growth with any other style's
break — each break also exists as an effect played on a picture of the figure
as it stood, so Marquee can burn and Blaze can fall to sand, and a style
paired with its own keeps the hand-written one — tilts and slants the whole
block, and holds back three layers a busy round cannot afford: the background
effects (rays, beams, tails, speed lines), the particles, and the shadows and
glows. *Copy settings* is that composition as JSON.
`#style=blaze&break=arcade&tilt=-6&view=one&combo=23` opens a state.

`foldiers-hud.html` is **foldiers' paper HUD catalogue**: what the round
writes over its paper map — the card of the region in hand and its actions,
the order ring, Send and its tick, the resources and the tags — in its second
round: **taped and folded**, the two ideas the first round's eight flat looks
left standing (the scrapbook's tape, the origami's facets). Nothing on it is
straight: every plate is an SVG generated from a seed — off-square corners,
hand-cut edges, a tilt, a fold (one crease, accordion, folded in four,
crumpled) whose creases BREAK the outline where they reach the edge, a
dog-ear showing the back of the paper, torn strips of tape — so a look is a
set of knobs rather than a CSS block; six presets are starting points and
*Copy settings* is the knobs as JSON. The backdrop is a frame of stage 1 shot
bare with the game's dev switch `?hud=0`
(`tools/lab/shoot-foldiers.mjs 1 --query hud=0`, into `lab/foldiers-hud/`).
The motor's own HUD is mocked in grey, for the room it takes. **`D · Crumpled`,
edited, is what ships**: the generator is plain polygons, ported onto the
canvas as THE PAPER of `games/foldiers/game.js` (each piece drawn once into a
cached canvas, then laid tilted), and its knobs are `LOOK` there — a retune is
a new *Copy settings* pasted over that object.

`foldiers-arrows.html` is **foldiers' order arrows**: every order the round
can give, in the round's own arrows and paper (copied from `game.js`), on a
dense map, before / after, and one scrap per kind. It is where **an order
carries its troops** was chosen: while you plan, a troop given an order
leaves the map and rides on its arrow as small paper discs, one a kind, no
count; Defend and Wait are one badge whose border is the looped arrow. What
ships is THE ORDER CARRIES ITS TROOPS in `games/foldiers/game.js`.

`foldiers-upgrades.html` is **foldiers' upgrades, works and weather**: what
the round knows and the map does not say, each tried in a few looks side by
side, in the same copied paper — the upgrades in force (a row of stamps, a
column, or worn by the pieces), what a fight adds up on the target's pin, the
engineer's palisade and bridge on their way (ghost, ringed badge) and built,
and the weather coming (rosette, its loss, a cloud, the region marked), with
a button that rings the bell. What ships is ported into `games/foldiers/game.js`:
the forecast's stamps, the cloud, and the works' ringed badges — the
column of upgrades has since become badges won on the map and kept in a
folding paper at the foot. Its fifth view, *Wonder*, is the flow of a stage with a
wonder, bell by bell, as a proposal: the wonder shining from the first tick
through the fog, and a tug-of-war gauge over it — yellow in the middle, Blue's
five steps one side, Red's the other, a step a bell toward whoever holds it.

`lowpoly-look.html` is **the look-dev bench for a 3D game in low poly**, and
it is where the final render of `prototype/dozerflip.html` is looked for: a
still slice of its world — a city of real models out of
`assets/model/kaykit-city/` (KayKit City Builder Bits, CC0, one palette
texture shared by every model; `assets/model/sources.tsv` says where each pack
comes from), plus what the kit has not got, made in code (the skate bowl, a
ride rail, trees, rocks, a pond, the dozer, a demolition site) — on a diorama
slab. Every layer of the look is a knob: the sun, the sky as an environment
light, soft shadows, GTAO, fog, a tilt-shift, a grade in linear light and the
tone mapping — and what GLOWS, which is what the night presets are made of:
windows, lamps and traffic lights lit through masks cut out of the kit's
palette texture (a kit model is one mesh, so a window is told by the swatch it
samples), neon, crystals and embers, with bloom, a handful of real lights,
light pools painted on the ground (one quad a lamp, where a real light per
lamp is what a phone cannot pay for) and a rim light. Seven presets, four by
day and three by night, and *Copy settings*. **Nothing reads as a second
pack** because everything samples ONE picture: the code-made objects are
painted with the kit's own palette texture (their UVs point into a swatch, top
to bottom, so they carry its gradient), the grass, the sea and the earth are
picked out of it, everything lit shares one roughness and one shading rule,
and that texture is a live canvas regraded as a whole — hue, saturation,
lightness, gradient strength, warmth, five palettes — and exported as a PNG.
That PNG is the art direction file: a game's colours change by repainting it,
not its models. The tier colour is tried
as an ACCENT (a band on the roof, a ring on the pavement, a tint) against the
prototype's full colour. Its pages run on three.js, which is vendored
in `lab/vendor/three/` (r170, MIT) and named by an import map, so they open
through `make lab` and never over `file://`; `?preset=N&cam=K&freeze=1` opens
a state for a headless shot. GTAO reads its normals off the depth there: its
own normal pass came out black on one kit tile. Three presets carry the
signature of the place rather than its light — *Snow day*, *Overgrown*, *Dust
bowl*: the library's biome over every object but the water, the lights and the
dozer, an ink outline read off the depth GTAO already renders (a line where
the depth breaks or bends, so a silhouette and a crease), and a still paper
grain in the grade.

`models.html` is **the 3D model library**: every object the studio can put in
a scene, shown the same way — one turntable, one light, the kit's palette
texture, a kit car beside it for scale and any other object in a second slot —
with its triangles, its size in units and in road tiles and the palette
swatches it samples, read off its UVs. Two sources and no third: the packs
downloaded into `assets/model/<pack>/` (licence in `assets/model/sources.tsv`,
read back into `assets/model/index.json` by `make models`, since a page cannot
list a folder) and **the objects made in code, which live in ONE module,
`lab/models/library.js`** — `ITEMS`, each `{ id, name, category, biome, tags, notes, build(ctx, opts) }`, the id `<category>-<descriptor>` as in the sfx
library, built standing on y = 0 in the kit's units. `lowpoly-look.html`
builds its trees, rocks, crystals, rubble and dozer from that same list, so a
new set (a forest biome) is items added there, seen at once in both pages. A
code-made object is seeded (*Reseed* shows its variants) and *Export GLB* bakes
it into a file — the way it becomes a model a 3D game could load. Houses and
buildings are assembled by the module's house kit (`Shell`): chamfered blocks
on a plinth, a frame and a sill on every window, a band at every floor,
roofs in courses, all in the swatches named by `C` — so a new one keeps the
family's look by using it — merged by colour into a handful of draw calls,
and turned to face +z as the kit's own buildings do. **A biome is the
signature laid over all of it**, kit and code alike: the same module's
`weather(material)` patches a material's shader so the faces turned up take
the biome's colour (moss, snow, dust), the walls take it from the ground up and
the foot of everything its grime, in patches cut by one noise — and less on the
ground than on a roof — while `tufts(object, biome, ctx)` adds the relief
(clumps of moss, lumps of snow, pebbles) where that same noise, an integer
hash computed bit for bit in GLSL and in JS, lets the patches be. A biome is a
row of `BIOMES`; the catalogue's *Weathering* select tries it on any object.

`hd2d-look.html` is **the HD-2D bench**: a game's own 2D cuts (its
`art.objects` and its three moods) stood up in a small 3D diorama built from
`lab/models/library.js`, to see whether flat painted pieces and a lit world
read as one picture. A sprite is a billboard standing on the middle of its
base, turned on the vertical axis and leaning back, animated in stepped frames
(a family's consecutive cuts make a flipbook); it is lit by the scene through
a normal map generated from its own alpha, casts its silhouette from an
invisible card turned to the sun, and sits on a contact blob. The scene can be
rendered at a fraction of the screen and blown up without smoothing, with the
sprites and the ground resampled so one texel is one render pixel and the
orthographic camera snapped to that grid. Its own depth texture carries the
sprites' alpha-tested silhouettes, so GTAO, the depth of field and the god
rays never see their quads. Six presets (pixel day and night, golden dusk,
paper standees, painted, and the flat baseline they are judged against);
click a cut, then the scene to place it. Same three.js setup as
`lowpoly-look.html`.

`village-3d.html` is **the 3D village**, the alternative to the painted hub
of `village.html` (Front): a game's doors — play, the map, the ranking, the
shop, the album, the daily road, the options, the barracks' five — as 3D
buildings on a small island, out of the KayKit pack and
`lab/models/library.js`, whose `village` set (pad, path, lamp, fence, banner)
was added for it. It keeps the 2D village's vocabulary — a ROLE per house,
its word the shell's own under its feet, the halo, the badge as a number,
`notify` and `light` with `every` / `delay` and `always` — and adds what 3D
owns: the CAMERA is part of the composition (yaw, pitch, distance,
projection, a finger's pan, a ±2° sway), and the LIGHT is a preset that
breathes warm and cold. EDIT places objects on a 0.25 grid; PLAY is the
player's view, where a tap on a door flies the camera to it and opens a mock
of what it opens. The door list says which of the game's doors (read off its
manifest) are still missing, *From the 2D village* lays its `web.village`
doors on the island, and nothing is written to the repo: the composition is
autosaved per game in the browser and *Copy JSON* hands it over as a
`web.village3d` block.

`mobile-menu.html`, `mobile-stages.html` and `mobile-end-screen.html` are **one
proposal on three screens**: a game's front end drawn the way a mobile player
already knows it — big labelled buttons, one Play that shines — as an
alternative to the painted hub of `village.html`, to the level map and to the
end screen (Front). They share **`lab/mobile-kit.css` and `lab/mobile-kit.js`**
(not pages; classic script, so the three still open over `file://`): the frame,
the top bar, the panel's wiring, the table of games and **the button**, which is
two axes — ten materials (flat is the motor's BUTTON block, raised, glossy,
candy, clay, glass, neon, sticker, glow, royal) and eleven colour schemes (per
role, pastel, deep, tinted, ramp, duo, accent, brand, gold, plate, light) — plus
the colour Play wears and the corners. **A panel's sections fold**: `MK.fold({ open })`, called
once after `MK.panel`, puts every heading behind a chevron (click, Enter or
Space), with *Open all* and *Fold all* above the first; the reader's choice is
kept per page in the browser. `mobile-stages.html` calls it, its layouts open
and the rest folded. Twelve looks pair them, **the look is
kept under one key and is the same on the three pages**, and every page has
three views: one frame, *All layouts*, *All looks*. Each keeps the shell's
vocabulary and content and marks what the shell does not have as a switch.
**Menu**: four layouts (**A · Tab bar**, **B · Big play**, **C · Tiles**, **D ·
Dock**), a ROLE per door with the shell's own word and a badge as a number, a
top bar with the level, the currencies with a "+" and the gear, a **No ads**
button that is gone once bought and a timed starter pack. Its *Toy* section
tries what no mobile menu has, something useless to fiddle with that changes no
menu and no round and never takes a door's tap. **The collection is what feeds
it**: the objects are the stickers the player OWNS and no other (*Stickers
owned*), and *Win a sticker* throws one more out of the album's door. One
background toy at a time, on a canvas behind the buttons — bouncers, a ball pit,
bubbles, an orbit around the character, or a sticker board the player dresses (a
tap sticks the next sticker, a drag moves it, a tap on it peels it off; kept per
game in the browser) — drawn as stickers, balls or arrows: a tap deflects, a
drag throws, a button hit shakes. Over it, extras that stack: a character that
answers a poke, sulks and falls asleep as its own shadow, a wallet that lets go
of what it holds (a coin bounces out of its pill, a ticket falls out of its own
like a sheet of paper, and the count goes down as one leaves and back up as it
comes home), a sticker that peeks from behind a button, a held finger that draws
the objects in, a finger trail and a Play that hops when left alone. **Stages**:
the thirty levels in five bands with the game's own band names and objective
sentence — **A · Saga path** (a road climbing from the bottom, a gate and a
chest a band, the character on the level to play, Play pinned at the foot), **B
· Worlds** (one band a page, six tiles), **C · World cards** (the bands as a
list, the current one open), **D · Ladder** (one row a level, its objective
written out) and **E · Expedition**, the map as a game of its own: a world
generated from a seed and climbed on ONE axis, six lands stacked from the bottom
of the screen (the five bands, then the summit) under clouds that lift around
what is cleared. It stands on one of two grounds. **Islets** is three layers, as
a village is two: a tile of the shared MAP LIBRARY repeated down the whole
climb, an islet a land out of the same library, each with its own ambience, and
what the seed draws in the middle of the islet's flat top, clear of the decor on
its rim. Every islet floats, in the four themes, so the ground slides slower than the
islets everywhere. The
library is `assets/image/map/`, cut from
`assets/image/master/game-map-<theme>-*.png`; it belongs to no game and holds
four themes — sky, space, lava, sea (`XMAP` in the page, which also says whether
a theme's islets hang in the air). A theme is its grounds
(`<theme>-background.webp`, then its moods, `<theme>-background-<mood>.webp`, so
two games on one theme do not look alike), its islets
(`<theme>-islet-<name>.webp`, one 720x1056 box for all, and a `summit` for the
last land), its cover (`<theme>-cloud-NN.webp`: the fog over what is not
explored — no two clouds alike, each with its own piece, size, mirror and tilt —
and two layers sailing past, one behind the islets and one in front) and its
floaters (`<theme>-float-<name>-NN.webp`, crumbs of the theme's own matter on
those same two layers). **A game takes its theme, its ground and its five islets
on its own** (`XGAME`; an islet of another family is written `family/name`,
and `assets/image/map/islets.json` is the record), and the panel overrides each: another theme, any ground
of it, the theme's islets in turn. The page's fourth view, *Map library*, is the
whole library on one board — what each game takes, then every ground, islet,
cover and floater of each theme, and as holes what is still to paint; a click
opens that piece in layout E. No tool of the repo encodes the library: its cuts
were made by a one-off script (a ground is one vertical period of its master, a
sheet one file a piece, biggest first). A land's name plate straddles the rim of
its own islet. **Cards** keeps the intro's scene under the map and each land as
a card on its BIOME's own scene (`XART` in the page: a game's band scenes and
four of its cut objects, read off the sources by hand). A land is 3x4 cells: its
six levels as a tree from the way in to the way out, and off the road a bonus
level, its gift, a treasure and a shrine. Its rules each ask something of ONE
world — a path opens on a level cleared, the road to the next world on levels
cleared in this one (and it is drawn as a LEAP, a dotted arc with no band under
it, where a path on a land is a road), the game's own objects beside the paths
give way under a few taps (a key under one of the three, coins, xp or a ticket
under the others), a key opens the padlock of a BONUS LEVEL (no star, a prize, a
gift past it), a world's CROWN (its six levels) opens the treasure another world
keeps and, the five together, the summit, and its eighteen stars open its
shrine. It is the one layout PLAYED in the lab: a level's card finishes it with
one to three stars and the map answers; the shell has none of it, its map is one
road. **F · Board** is the route picked in `map-routes.html` (route I) laid on
E's islets, grounds and clouds: every band is a board of four columns by six
rows on its islet's flat top — five levels and a KEEP, the band's sixth, whose
fall breaks the board's lock — with junctions, bridges that are down, doors, a
star gate, houses and more than one way out, written as text (`MAPS` and
`VEILS`) and GENERATED from the game and the *Map seed* by
`packages/front-casual/boardgen.js`, the generator the game ships — no level
and no way out behind a rock, a curiosity, a bridge or a secret, a portal
ending one road (docs/FRONTS.md, *The board*). **A portal is worth taking when it is a promise**: the
first islet shows a level of world 4 standing in a portal, in world 4's
colours, with no road to it and a *World 4* tag over it (`Q` in `MAPS`,
`FAR`); its way in, `W`, is hidden on world 4 under a curiosity, and breaking
the curiosity shows it — taking it lands on the far level, which is numbered
and played with world 4. It starts where the panel's progress knobs say, as layouts A to E do: the lab's own
player clears it quietly up to *Reached level*, every level at three stars
with *90 stars*. Three stars on a marked level set off an event on the way
back to the map (the board dims, the effect plays, the thing lands), the map is
flown over on arrival from the summit down to level 1, the pawn walks the roads,
and the clouds cover whatever is more than a few steps ahead. Its panel rows are
the routes lab's own (`bIntro`, `bTap`, `bHint`, `bFx`, `bCamera`, `bFog`…).
**A board stands on the bare ground of ITS islet and on nothing else**: the
template's rectangle is a promise a painted islet keeps only roughly (a palm
tree leans in, a crystal stands on a corner, the cliff starts higher), so each
band reads the islet's own zone (`ZONES`, read off the picture by
`islets.mjs zones`) and fits its grid into it — the shape kept, the spacing
across and down and the place moved, the widest fit nearest the middle first
with a margin, so no level, piece or road lands on the decor. Where the ground
is short, the band's pieces are drawn at 90% then 82% of their size before any
of them may touch the decor; a board that fits nowhere says so in the console,
and that islet wants repainting with a wide flat top (`wide` in its brief).
**What stands on the roads is the grammar of `map-kits.html`**, in its
bevel finish: every element a tile of one size — a diamond, a castle for the
keep, a hexagon carrying its number for a bonus level — in the game's own
primary colour, in three states only: unknown (grey, a "?", which is also
what a place out of reach shows), known (its number or pictogram, a level's
stars under it, brighter at one and two stars) and gold (three stars, a
piece taken, a lock open), what a lock asks for in a tag under it. The
boulder and the portal stay painted pieces (`piece-boulder-1..3`, which crack
at every tap, then `piece-pebble-1..6` along both edges of the road it freed;
`piece-portal-blue` for a way in and `-orange` for its way out). The roads are
four kinds: faint dots toward the unknown, a road, the road a secret reveals
drawing itself in, and the bold leap; a portal draws no line. Its tiles are
64 design px, small under a thumb. A tap opens the level's card. **End screen**: the shell's beats (stars one after the other, a score that
counts, the coins as a sum flying into the wallet, the way on last) in **A ·
Ribbon card**, **B · Full bleed**, **C · Bottom sheet** and **D · Reward
first**, for three, two, one star or a lost round; the ad offer, D's multiplier
needle and a second chance are off by default, as every ad offer is in the
shell. The stars land as a podium (left, right, then the big one in the
middle), the score wears in gold the digits the coins are counted on with the
sum right under it, the title can be left out, and the way out is ONE row in
every layout — home, the level again and a big NEXT that goes back to the map
(RETRY on a lost round, the map beside it); the ad offer's multiplier is a
slot reel of x2, x5 and x10 that lands, holds and spins again, the tap taking
what it shows. The pages write nothing: *Copy settings* is the panel's JSON, and it is
what the front's `defaults.json` holds for every game, or one game's
`web.casual` for what it changes —
the button block of `packages/front-casual/kit.css` is the kit's, renamed into
the shell's namespace (`.mb` is `.czb`, a material `.cz-mt-<name>`), so a change
to the button is made in the kit and ported ([docs/FRONTS.md](docs/FRONTS.md)).
`#game=vipera&layout=tabs&lang=fr&look=candy` opens a state. The kit's table of
games (palette, CTA, font, the house each role wears, the bands and the
objective) is read off the sources by hand, so a game changed since is not
followed.

`map-kits.html` is **the map tiles**: ONE grammar for everything on the board
of layout F, chosen after ten kits of four or five states an element read as
noise. Every element is a tile of the same size — a diamond, a castle for the
band's keep, a hexagon carrying its number for a bonus level — in THREE states
and no more: unknown (grey, a "?"), known (the GAME's primary colour, its
number or pictogram, a level's stars under it, one star a shade brighter and
two brighter again) and gold, shining (three stars, a piece taken). What a lock
asks for (a key, 18 stars, the keep) is a tag in the stars' slot, never a
state, and a lock's gold tile shows it open (the padlock unlocked, the star
gate's arch with its passage empty); the boulder and the portal are not tiles
but painted pieces of the map library, greyed while unknown — the boulder
cracking a little more at every tap (whole, cracked, about to burst), which
tells the player a tap changes it with no gauge, then, once broken, its pebbles
laid along both edges of the road it freed, in the road's own direction; the
blue portal for a way in, the orange one for its way out; the roads are four
kinds and a legend beside the sheet draws them: faint dots toward the unknown
(a bridge still down included), a road once both ends are known (a bridge laid,
or a road between two gold tiles, is a road too), the road a secret reveals
drawing itself in, and the bold leap between islets — and a portal has no line
at all, since its point is to go where no road leads. Only the finish varies
(bevel, flat, glossy, ink), on one board laid on a real islet and a sheet of
every element in its three states; `#view=one&fin=ink&game=arcider` opens a
state. Nothing ships from it: the finish picked is ported into the board of
`mobile-stages.html`.

`islet-template.html` is **the islet template**: the pattern every islet of the
map library is painted to, written once (`T` in the page, every number a
percentage of the 1024x1536 master). An islet promises ONE thing, a zone of
bare, level ground in a known place whatever its theme: the rectangle from 18%
to 82% of the width and from 15% to 75% of the height, less its four corners cut
at 45 degrees by 14% of the width — an island is an oval and its decor gathers
there — with a 2% margin nothing leans into. Around it the decor has its bands
(the tall pieces along the back edge, medium ones down the two sides, low ones
only along the front edge, the underside of the floating island below 84%), the
outline comes within 2% of the canvas, and the camera is one for all: an
orthographic three-quarter view pitched 60 degrees down from the horizon,
straight on, lit from the top left. The summit keeps a disc clear instead. Three
things come out of the page: the template drawn to scale and exported as a PNG
to lay over a picture (`lab/islet-template/`, an overlay and a guide, never
handed to the image model as they are — a model given a diagram paints the
diagram); **the check**, every islet master of the library and any file dropped
on the page under the template, with what it measured — the canvas filled, the
zone all ground, and which of the 20 places a level can stand on has something
on it, read against the islet's own ground (its median colour and how far its
texture strays) — as a hint and never a verdict; and **the brief** for the image
model, one complete block per islet. Layout F of `mobile-stages.html` stands its
tiles on the same numbers and uses no corner of its grid, so a change to `T` is
a change to `BD.build`. The measures read pixels, so the page is opened through
`make lab`.

`islet-library.html` is **the islet library**: every floating island of the
level map on one page, read off `assets/image/map/islets.json`, which is the
library itself — the islets, the brief each picture was asked for, and the five
islets and the summit each game takes, in the order of its bands. An islet
belongs to no game and its name says so (`sky-forest`, `lava-foundry`,
`sky-casino-vault`): its master is
`assets/image/master/game-map-<family>-islet-<name>.png` and its cut
`assets/image/map/<family>-islet-<name>.webp`. The four families (sky, space,
lava, sea) say what the island is made of, not who may use it: every islet
floats on a wedge of rock, none stands on legs or lies on the water, so
marshmelt's caldera is `sky-volcano` and gelatile's jungle is `sky-jungle`.
**The same file holds the three other layers of a map**, and each game names
its own: one `ground` (the tile repeated under the islets,
`<family>-background[-<mood>]`), one cloud set (`<family>-cloud[-<variant>]`,
nine or ten pieces, biggest first — a variant may be the family's own sheet
under a colour filter, written `from` + `filter`, as dusk, night, storm, violet
and felt are) and its floater sheets (`<family>-float-<name>`, nine pieces a
sheet, in the game's own look: origami for foldiers, gears and marbles for
gearball, lucky-cat tokens for pawko). A sheet is named by what it shows, never
by a game, and two games may take the same one. **Two more files belong to
every game at once**: the BOARD PIECES (`pieces` in the JSON, three sheets,
`assets/image/master/game-map-pieces.png`, `game-map-pieces-more.png` — the
boulder's rubble and the blue and orange portals — and
`game-map-pieces-boulder.png` — the boulder whole, cracked and about to
burst — and `game-map-pieces-pebbles.png` — six fragments a broken boulder
leaves along both edges of its road — each painted with the sheet before it attached as the style
reference, cut by name into
`assets/image/map/piece-<name>.webp`) and the ZONES
(`assets/image/map/zones.json`, generated): where each islet's ground is
really bare, a grid of 20 x 30 cells of 36 px over its cut, a cell kept when
it is opaque, close to the ground's own colour and no busier in EDGES than the
middle of the plateau (a prop the colour of the ground, a hay bale on golden
paper, still has an outline), and joined to the middle; a hole of up to three
cells enclosed by that ground (a tuft, a leaf) is ground.
Three views: the library by family, with the games that take each islet, then
the grounds, the cloud sets and the floater sheets; one row a game, its five
bands and its summit over its own ground, then its kit (ground, clouds,
floaters); and one islet alone, large, under
the template's keep-clear zone, its bare ground in green and a sample road of
level markers, on its family's ground. A dashed card is an islet listed and not painted yet.
`node tools/lab/islets.mjs` is its tool: `check` (every band of every game has
an islet, every islet its master and a fresh cut), `list`, `prompt <id>` (the
brief for the image model, one complete block built from the template's
numbers; a brief may ask for `sparse` decor at one scale, or a `wide` flat
zone; a floater sheet, a cloud sheet and a ground have a brief too), `cut`
(master to 720x1056 WebP, in a headless Chrome), `tint` (a cloud variant's
master, from its source under its filter), `sheets` (a cloud or floater sheet
cut into its pieces by the components of its alpha, the biggest brought to one
size; a ground cut to one period, its seam faded on a thin band; the board
pieces read row by row and named), `zones` (the bare ground of every islet,
read with ffmpeg; run it again on an islet whose cut changed, `check` says
which) and `sync`, which writes the lists and the zones into the two lab
pages that carry a copy of them
(`mobile-stages.html`, `islet-template.html`). What the
library let go of is in `assets/image/trash/`, never deleted. The page fetches
the JSON, so it is opened through `make lab`.

`map-routes.html` is **the map routes bench**: the SHAPE of the level map's road
and what hides along it, with no decor at all — no ground, no islet, no cloud,
which are layers laid over a route once one is chosen. Nine routes on one
engine, each played in the lab (a level is finished from a card with one to
three stars, and the map answers), the scroll vertical and nothing else: **A ·
Serpent** (the classic winding road, every kind of secret once), **B · Braid**
(two lanes that part and meet, a rung thrown between them), **C · Tree** (a
trunk, keys at the end of the branches, gates that ask for them), **D · Rings**
(go round either way, the whole ring opens its heart), **E · Web** (a lattice
with no order, three three-star neighbours close a gold triangle), **F ·
Honeycomb** (cells in the fog), **G · Caves** (a second layer under a switchback
road, swapped in by a lantern), **H · Archipelago** (islands with no road
between them, leaps and portals) and **I · Board**, the one the user's reference
asks for: a grid of roads read at a glance, five boards stacked, each with
junctions the road simply runs through, levels that bar the way until they are
cleared, a keep whose fall breaks a lock elsewhere on the board, bridges that
are down, doors, a star gate, houses on dead ends and more than one way to the
way out — so levels are skipped, and a skipped level is a reserve of stars. Its
boards are DRAWN in the page, one character a place and one a road (`BOARDS`),
with a second grid of the same shape saying what three stars reveal or build
(`VEILS`): a board is edited as text. One model for all nine (`world()` in the
page): a NODE is a place (level, bonus level, junction, chest, key, gate,
portal, cave mouth, rock, odd spot), an EDGE a way (road, leap, bridge, vine,
tunnel, warp), and a SECRET a condition — three stars on these levels, or these
places done — plus the nodes and edges it reveals, the bridges it builds or the
locks it opens, and the effect that announces it (shockwave, travelling light,
lightning, collapse, column of light, swirl, planks laid one by one). The pawn
WALKS the roads to the place tapped, junction by junction. **On arrival the map
is shown whole**: the camera starts on the far end and glides down to level 1 (a
tap cuts it short; once per player in a game), and a secret's effect plays
large, for a second or more, on a map dimmed for it. The panel compares what the
routes share: whether a level holding a secret says so, what three stars do
where nothing hides, one effect forced on every secret, the camera travelling to
a secret off screen and back or a chip pointing to it, the fog, and an x-ray
that draws everything still hidden. *All routes* is the nine side by side under
the x-ray; *Next step*, *Play to the top* and *Three stars everywhere* are the
lab's own player, and the spoiler list names every secret of the route on
screen. `#route=board&seed=2&xray=1` opens a state. Nothing ships from it.

`forge-tower.html` is **the tower's look bench**: the forge, the basket and
the tower stacked by hand (docs/META.md, section 3c) on every game of the
catalogue, each with its own bricks, plinth, forge and side-view background —
one folder a game, `lab/forge-tower/<slug>/`, and the page lists whatever
folders exist. A game's set is four painted pictures (a sheet of sixteen
bricks in four rows — rough, cut, polished, slippery —, a plinth, a forge, a
background) cut by `cut-bricks.mjs`, `cut-plinth.mjs`, `cut-forge.mjs` and
`cut-bg.mjs` beside the page — the first also reads each brick's collision
polygon off its alpha, and the forge's mouth and hopper are read off its
picture by eye and handed to its cut — and `to-webp.mjs` turns the folder
into WebP. The panel moves the forge's price and odds and the
hand's feel; `tools/lab/tower-art.mjs <slug>` is what publishes a set to
`assets/image/tower/<slug>/`, which is all the build reads.

`character-anim.html` is **the character animation bench**: rigged characters
free of rights — four KayKit adventurers, two KayKit skeletons (CC0, Kay
Lousberg) and Quaternius's RobotExpressive (CC0), in `assets/model/` with
their rows in `sources.tsv` — plus **the stickman**, a character made in code
(`lab/models/stickman.js`: a rig of bones in the canonical layout, a rigid
capsule body). Twelve animations are WRITTEN in the page rather than taken
from the packs — idle, walk, run, jump, crouch, punch, kick, wave, cheer,
dance, hit, knockout — as poses in plain angles on a canonical rig, and
retargeted onto every skeleton: bones matched by name, each rig's rest pose
corrected to the same one (the KayKit rigs are in T-pose, the robot in an
A-pose), every angle applied in the character's own axes, and the lowest
contact put back on the ground each frame, so one pose lands on a chibi and on
a 1.8 m stickman alike. The packs' own clips are one switch away for
comparison. Ten cameras (free orbit, turntable, front, three-quarter, side and
isometric in orthographic, behind the shoulder, top-down, low angle, close-up)
and a lineup of every character; *Export GLB* hands over the stickman with the
twelve animations baked as clips. `#char=knight&anim=run&cam=side&t=0.3` opens
a frozen state for a headless shot.

Last, `level-map.html` is the 30-level map that would sit between the web menu
and the round — a forking road walked on an invisible 6-column grid (see
[docs/LEVELS.md](docs/LEVELS.md)). None of these pages ship, and they are the one
place in the repo allowed to load a file out of `assets/` by relative path.

Start a new one from **`lab/_template.html`**: a single page, inline CSS and JS,
a control panel on one side and the thing being tried on the other. Same
anti-dependency rule as everywhere else — no framework, no CDN, no web font.
And the same casing rule: the page's strings are written in normal case, and a
page that MOCKS a game screen carries its own copy of `upper()` so its capitals
lose their accents exactly as the motor's do — `button.html` is the one to
copy it from. A page that is only a control panel needs none: its buttons read
*Apply* and *All*, which is what a tool's chrome should look like anyway.

**A script that drives a headless Chrome imports `tools/lab/chrome.mjs`, and
there is no second way to do it.** Ten tools launch a browser over the DevTools
protocol, and the teardown at the bottom of the file is the one line a run never
reaches when it matters — a throw mid-shoot, a Ctrl-C, a CDP call that never
answers, a window closed on the node process itself. The cost is invisible and
it compounds: a headless browser nobody can see still holds a GPU context and a
few hundred megabytes, and a leftover profile is 50–180 MB of `TMPDIR` that
nothing ever comes back for. The module is three mechanisms because no single
one covers every way a script dies — `reap(child, {label, deadlineMs})` for the
signals and the throws (SIGKILL, never SIGTERM, which a headless Chrome
survives), a deadline for the hang that raises no exception, and
`sweep(prefix)` for the one case no in-process handler can cover, a node that
was itself SIGKILLed: the NEXT run adopts the corpse. Call `sweep` with the
script's own mkdtemp prefix **before** its own `mkdtempSync`, so the run cannot
eat the browser it is about to start. Two rules make the adoption safe and
neither may be relaxed: a process is a candidate only if it is HEADLESS and its
`--user-data-dir` sits under that prefix, and the disk pass removes a dead
browser's PROFILE and nothing else — `bench-raster` leaves its `rows.json` in
that same directory and prints the path.

## Motor APIs — use these instead of reinventing them

Frame & input (section 3):

- `view` — `w`, `h`, `scale`, `dpr`, `insetTop`, `insetBottom` (design px).
  `view.dpr` is the design→device pixel ratio: size every cached canvas with it
  and never read `window.devicePixelRatio` in a game. `CONFIG.pixelRatioMax`
  (1 to 2) caps it for one game, read on every fit — chainring steps it down
  on a phone that cannot hold the frame rate (its QUALITY GOVERNOR; `?q=0|1|2`
  pins a level).
- `Layout` — `top / bottom / foot / left / right / w / h / cx / cy`: the band gameplay
  may use, already clear of the HUD, the CTA bar and the device insets, and
  **never closer to the glass than the house margin** — `CONFIG.layout.safePad`,
  26 design px, a FLOOR on the four edges and not an addition (a playable's
  150px HUD and 112px CTA bar already exceed it; the edge it bites is the bottom
  of the web and android builds, where `ctaHeight` is zeroed). Every instrument
  and every readable word a game draws is anchored inside it — `Pop.show` and
  `Pop.text` are clamped into it by the motor. It is **not a clip rect**: a lava
  lake, a scrolling lane or an expanding shockwave is meant to bleed off an edge
  and is drawn outside `Layout`, as it always was. **`Layout.foot`** is where
  an INSTRUMENT anchored at the bottom stops (a cannon, a launcher, a queue):
  the top of the web round's foot bar, and `Layout.bottom` on a playable. See
  [docs/ENGINE.md](docs/ENGINE.md).
- `Input.on("down"|"move"|"up", fn)` — unified mouse+touch in design space.
- `Input.swipe(dir, dist)` / `Input.at(type, x, y)` — synthesize a gesture. This
  is what the desktop keyboard rides on: SPACE starts, replays and — for
  `tap` / `hold` games — taps at `Layout.cx/cy`; **← / → (or A / D) fire a whole
  left/right flick for `swipe` games**, so a swipe mechanic needs no keyboard
  code of its own; ↑ (or W) fires an upward one when the game sets
  `CONFIG.swipeUp` (triverse's jump). Opt out with `CONFIG.keyboard = false`.
- `Loop.start/stop/pause/resume` — rAF loop with clamped `dt`. `Loop.rate(k)`
  is a time scale on the simulation only: the frame keeps rendering, `update`
  gets `k * dt`, and `start` resets it to 1. The web target's three-star finish
  is what ramps it.
- `Sound.ui(role, vol, rate)` — **the house sound kit**, the way the SHELL plays
  sound: `tap open close deny tick coin score star gain buy draw reward win fail`,
  injected into every game by the builder from `assets/audio/kit/`, levelled to
  one loudness so `vol` is mix. `open` / `close` are the view system's own doors
  and are never called by hand. A game never embeds these sounds; see
  [docs/ENGINE.md](docs/ENGINE.md#soundui--the-house-sound-kit).
- `Sound.unlock()` (in a user gesture), `Sound.clip(name,vol,rate)` — the way a
  game plays sound: one clip from `assets/audio/sfx/` per event, pitched with `rate`
  rather than duplicated. `Sound.cue(name,vol,rate,freq,dur,type)` plays the clip
  when the game ships one under `name` and a synthesized beep otherwise;
  `Sound.beep(f,dur,type,vol)` / `Sound.arp(freqs,step,dur,type)` are that
  fallback. **One call per case**: when a condition picks the volume, the
  pitch or the key (`mid ? 0.42 : 0.5`), write one call per case —
  `if (mid) Sound.clip("fling", 0.42); else Sound.clip("fling", 0.5);` — so
  `make events` gives each case its own line to tune, check and remove. A
  value that MOVES with the round (a combo ladder, `clamp(k…)`) stays one
  expression: that is the game's melody, not two events.
- `Music.start/stop/duck/unduck` — the looping background bed. A game only
  embeds `ASSETS.sounds.music` and sets `CONFIG.music = { volume, fade }`; the
  shell starts it, ducks it on the end screen and pauses it off-screen, and the
  loop seam is crossfaded so the track need not be seamless.
  `Music.play({ from, length, rate, gain })` loops **one section** of that
  track instead of all of it, and switching section crossfades — which is how
  one long file becomes a bed per biome plus a quiet, slower one for the menus
  (`CONFIG.music.menu`), at no cost in bytes. `games/arcider` is the reference
  and [docs/MUSIC.md](docs/MUSIC.md) is the procedure for replicating it — read
  it before cutting a game's bed into sections. A long track ships whole on the
  web only (`web.music`).
- `Beat.beats/next/pulse/period/seconds` — the musical clock, for a game played
  on the beat. Add `bpm`, `beatOffset` and `loopBeats` to `CONFIG.music`, then
  schedule on the grid and interpolate toward it (never accumulate your own
  timer, it drifts). It runs off `dt` when the track is missing or muted and
  phase-corrects onto the audio clock without snapping — the clock of what is
  HEARD: the device's output latency is read off the context and taken out
  (`Beat.latency()`). **A tap is graded with `Beat.at(p.t)`**, the clock at the
  instant the finger landed (`p.t` is on every pointer event), never with
  `Beat.beats()` in the handler, which is the last frame's; and the sound that
  answers a tap is played first in the handler. Reference: `games/chainring`,
  measured with `node tools/lab/bench-chainring.mjs` (the frame by layer, the
  tap on the main thread under a CPU throttle).
- `Store.get/set/del` — localStorage with an in-memory fallback, so a best score
  survives the session even where a sandboxed iframe makes localStorage throw
  (itch, a portal). **`"bestScore"` is renamed to `"best:<slug>"` inside `Store`**
  whenever `CONFIG.slug` is set (the web build injects it): the split site build
  serves the thirteen from one origin, and a bare key there is one score for all
  of them. Ask for `"bestScore"` as before — never write the scoped name.
  `Rand.range/int/pick/chance`.
- `Lang.t(str)` / `Lang.code()` — the FR/EN dictionary a game declares in
  `web.copy.<lang>.strings`, keyed by the English. The motor already translates
  every word it writes; a game calls `Lang.t` only on a literal it
  CONCATENATES or paints on the canvas itself, never on a comparison or a
  storage key. See [docs/ENGINE.md](docs/ENGINE.md#lang--the-game-in-the-players-language).
- `upper(str)` — capitals, the house way: accents come off and a lowercase run
  glued to a digit (a unit, a multiplier) is left alone. The motor already
  shouts everything it writes — `CONFIG.copy`, `Pop`, the HUD, the end screen —
  so a game calls it only on what it paints itself with `ctx.fillText`. Every
  string in the repo is written in normal case; this is the only way it reaches
  a screen in capitals. See [docs/ENGINE.md](docs/ENGINE.md#upper--capitals-are-a-look-not-a-spelling).
- `preloadImages(done)` + `Images[key]`. `rgba(hex,a)`, `clamp(v,lo,hi)`.
- `freeCanvas(cv)` — frees a cached canvas being REPLACED (zeroes its size,
  returns null). A cache built from `reset()` is keyed on what it is made of
  (viewport, `view.dpr`, band, art decoded) and rebuilt only when that changes —
  never once per round: the garbage of a replay is a mid-round GC hitch a few
  rounds later. See [docs/ENGINE.md](docs/ENGINE.md#engine-basics).
- `Icon.draw(ctx,key,cx,cy,size,colour)` / `Icon.get(...)` — a pictogram from
  the shared `assets/motor/lucide/` pack, encoded with `node tools/lab/embed-icon.mjs <name> --key icoThing` into `ASSETS.images` and tinted here. Icons are stored
  white, so never `drawImage` the raw SVG.
- `Fx.burst/ring/shake/flash/freeze` — the canvas juice layer; the frame
  pipeline updates and draws it for you. It holds no text: every word a game
  writes is `Pop` or `Notify`.
- `Enter.begin(x, y)` / `Enter.end()` — **the round's entrance**, on every
  round of every game: the ground ALONE for a full second, then each element
  the game wraps in those two calls falls from the glass onto its place, one
  after the other in the order `render()` opens them, then the HUD drops in —
  1.8 to 3.6 s, a tap skips it. `Enter.begin(x, y, { last: true })` lands one
  element whole after all the others (echomaze's labyrinth, which is there to
  be memorised); `{ rank: n }` lands it in its rank's wave without moving it
  in the paint (gearball: gears, then track, then the return behind). The
  world, the clock, the beat and the input are held meanwhile,
  the round's music starts on landing, and `Pop.show` / `Notify.say` fired
  during it wait for the landing. A `begin` that returns false is not there
  yet: skip it, no `end`. Outside the entrance both cost nothing.
  `CONFIG.enter = false` opts out. See
  [docs/ENGINE.md](docs/ENGINE.md#enter--the-rounds-entrance).
- `Confetti.burst(n)`.

Shell (section 5):

- `HUD.setScore/setScoreNow/punch/setLeft/setRight` — the top band.
- `Pop.show(style, {word, sub, at, rot, cls, hold})` — the comic / manga callout
  layer, and **the place a game writes what the player just DID**: score
  gains, combos, every beat that celebrates a player action, a power fired, a
  mistake as it happens (`alert`: "Combo lost", "Miss") and the state that
  action leaves behind ("Shield down"). An event the player did not make, a
  refusal, a record and a mechanic met for the first time go to `Notify` below;
  a rule goes to the guide.
  Styles: `score alert streak bonus ribbon combo perfect manifest danger record ultra vert`. Catalogue and live preview: `lab/overlay-pop.html` (`make events` → `/pop`); what a
  given game already fires, in that game's own build: `make events`.
- `Pop.text(x, y, str, {color, size, tier:0..3, life, vy})` — **the same
  system's other half**: a number floating up from a point in the world, drawn
  on the canvas instead of in the DOM. Use it for the VALUE a hit pays (`+40`
  over the brick) and `Pop.show` for the MOMENT it crosses (the milestone). It
  was `Fx.text` until the two were merged — a game writes its words in one
  place, and `Fx` is pure juice. Uncapped and cheap; only draws while a round is
  running. **The thirteen share one look for it** — `size: 22, life: 0.6, tier: 1`, taken from blight's JOKER — and only the `color` is the game's,
  because the colour is data (the brick that was hit, rot against clean) and the
  rest is style. Each value is painted ONCE into a pooled canvas and blitted
  (no blur, no stroked text per frame), and measured on its first frame — so a
  call from a tap's handler costs nothing there.
- `Notify.say(word, {sub, kind, icon, key, hold, guide, keep})` — **what HAPPENED
  to the player, on every screen**: an event they did not make (a wave or a
  boss arriving, the lava surging, overtime, the camp's day), an input refused
  that they tried anyway ("Out of reach", "Follow suit", "Not enough coins"),
  and anything at all said outside a round — the village, the map, a view, a
  card (the web shell's army, OPTIONS and meta layer call it through
  `window.__WEB__.Notify`). `guide` is a page of the game's guide, which the
  notice's line in the "!" log opens. **`Notify.learn(id)`** (`Notify.learn(id, null, { mark })` to re-tell)
  is the one way to name a MECHANIC met for the first time: once per player
  ever (`guide:<slug>` in Store, erased by OPTIONS), as "New: \<title of guide
  page `id`>", paced (two a round, the rest summed up as it ends) and marking
  the page NEW in the guide; `mark` re-tells a rule under a new value. Its old
  `(id, word, { sub })` form is still read, and its words are said only where
  there is no guide (a playable). **A record
  beaten is the motor's**: `Record` says "New record" once a round, the moment
  the HUD score passes the best (the level's own on the map), and a game
  writes nothing for it. `kind` is `info gain good warn loss rare`, a colour
  and a default icon; `icon` is a shell piece (`coin ticket super xp star sticker trophy`, painted where the build has `CONFIG.shellArt`) or a
  pictogram (`info warn lock unlock heart user check x hourglass sparkles eye trash`). **One look, and none of it is a game's**: a chip of the wallet
  band's family pinned top-right — under the band on a view, under the HUD in
  a round — newest on top, four at most, the same notice twice bumps a `×N`
  instead of stacking, a warn or a loss shakes, a timer line drains for 2.2 s,
  and it leaves by flying into the chip it is about (`Notify.target(fn)`,
  registered by meta.js) or lifting away. The last ten are kept, newest first
  (`Notify.history()`, `Notify.onLog(fn)`; each entry is UNREAD only while it
  is news — until the round it was said in is over, until the view it was
  said on is left, or, for a guide page and a `gain` / `rare` said outside a
  round, until the log is opened; `keep: true | false` overrides, and
  `Notify.pass(scope)` is what the motor and the view system call), and the web band reads them back
  behind its "!" chip. Tap dismisses, press holds — except
  in a round, where the layer is pointer-transparent so it never eats the
  game's tap — save a notice carrying a `guide` page, which a tap opens on
  that page, the round paused under the card. The one knob is `CONFIG.notify = { round: "bottom" }` for a board
  that fills the top of the frame (bouncetry, echomaze). Chosen in
  `lab/notify.html`; see
  [docs/ENGINE.md](docs/ENGINE.md#notify--the-one-voice-for-information).
- `ScreenFx.play(name, opts)` / `hold(name)` / `release(name)` — **the
  full-screen effects**, called by what happened: `hit danger bonus heal shield power ice fire poison water mud wind knight-blue knight-red sunburst speed dark`. Never paint a tint, an edge or a frame over the whole screen by
  hand: a preset is retuned with `CONFIG.screenFx`, a new one is
  `ScreenFx.define`, and a painted frame is worn once the game adopts it
  (`"frame-ice": "game-frame-ice"` in `art.objects`), its edge standing in
  until then. Tuned in `lab/screen-fx.html` (*Template screen FX*), which
  loads `packages/shell/screenfx.{js,css}` as they ship; a change there passes
  `make test` (`tools/test/screenfx.mjs`) and is measured with
  `tools/lab/bench-screenfx.mjs`. See
  [docs/ENGINE.md](docs/ENGINE.md#screenfx--full-screen-effects-by-name).
- `Overlay.vignette/clear` — the free-colour glow over the frame (the colour
  of what was just picked up), drawn by `ScreenFx.glow` under the HUD, and the
  way to wipe the layer. It carries no word: the motor's old
  `toast/banner/reward` were deleted when `Notify` took the informative words.
- `Cross.add(card, fn)` / `Cross.corner(layer, fn)` — **the way out of a
  card, on its top-right corner**: the one cross every card wears (motor.css,
  CARD), for a game whose own sheet is a `.mt-card` over its round — the web
  shell's modal builds its own. `corner` is for a card with no plate (the
  frame's corner). Never write a "tap to close" line, and never put a count or
  a tag on that corner: a count is `.mt-pin`, top-left. See
  [docs/ENGINE.md](docs/ENGINE.md#cross--the-way-out-of-a-card-on-its-top-right-corner).
- `Decor.dress(node, {count, spots, size, opacity, front})` / `Decor.clear(node)`
  — one to three of the game's own painted objects around a screen, out of
  `assets/image/embed/<slug>-decor-NN.webp`. The motor dresses the end screen and the
  round on its own; a new screen calls this. Never more than three.
- `Round.left()/elapsed()` — the clock.
- **`?perf=1`** on a game's URL — the on-device readout: fps, worst frame, and
  how much of it the main thread owned, so a stutter is attributed to script or
  to paint/raster instead of guessed at — plus the audio delay the device
  reports, how long the last press waited for its handler, and the canvas in
  pixels. Off, and inert, without the flag.
  `&off=vig,decor,word,pops,fx` switches a suspect off on the device, which is
  how a spike is attributed to a layer rather than argued about, and
  **`?perf=bench` runs the whole variant sweep on the device itself** and prints
  the table — the only measurement whose ordering transfers, because a laptop's
  rasterizer and a phone's GPU disagree about what is expensive (see
  docs/ENGINE.md and tools/lab/bench-raster.mjs).
- `endRound(result)` — the single way a round ends. `onResult(fn)` registers a
  filter that may rewrite the result before the end screen reads it; the motor
  registers none, and the web target's level layer is what uses it.
  `onOutro(fn)` is the beat BETWEEN the round and the end screen: the clock is
  stopped, the loop is left turning (which is what a slow motion needs), and the
  screen waits for the `done` the hook is handed. Same rule — the motor
  registers none, a playable keeps the straight cut. Hooks CHAIN in the order
  they were registered: the level layer's first, then the army layer's prisoner
  offer. `onReveal(fn)` is the same contract at the other end of the end
  screen: called where the way out would land, it holds the buttons (and the
  SPACE that replays) until its `done` — the meta layer's ceremony, the three
  stars turned into gift boxes and the map's stickers, is the one user.

## Ad-network glue (section 4) — do not remove

- `Ad.whenReady(cb)` gates the start on MRAID being ready (falls back instantly
  when running standalone).
- `Ad.openStore()` is the **only** way to send the user to the store. Wire every
  CTA/install button to it.
- `Ad.watchVisibility()` pauses the loop while the creative is off-screen.
- `Ad.track(event, data)` is a logging stub — replace with a network SDK call if
  a campaign needs analytics.

See [docs/AD_NETWORKS.md](docs/AD_NETWORKS.md) for MRAID and per-network detail.

## The site

`site/` is the public newrare site — a studio page listing the playables, the
store apps, the studio and the legal terms. Static HTML, CSS and JS, no build of
its own, deployed by Vercel from this repo.

- **Six files own it**: `index.html`, `privacy.html`, `style.css`, `script.js`,
  `analytics.js` and `games.js` (the playable catalogue). `image/` holds the site
  art and the store-app screenshots, and `app-ads.txt` sits at the root because
  AdMob reads it there.
- **Every page loads the same `script.js`**, so each `init…()` returns quietly
  when its markup is absent. Add a page, not a second behaviour file.
- **Bilingual FR/EN through one attribute pair.** Any text node carrying
  `data-fr` and `data-en` is filled by `applyLang()` — a `<meta>` gets it as
  its `content`, which is how the description and the share card are written
  in both languages, and `<title>` carries the pair too. Never hard-code a
  visible string in the markup, and never add a third mechanism.
- **On the built site the language is the URL's.** `build-site.mjs` writes every
  page twice — `/…` in English, `/fr/…` in French — because a crawler runs no
  toggle: one address holding both languages is one language to a search
  engine. A built page names its twin in `<link rel="alternate" hreflang>`, and
  `script.js` reads that: the toggle is then a navigation to the other address,
  and the choice is remembered in `localStorage`. One line in the `<head>`,
  written by the builder, sends a visitor to their language before the page
  paints — a saved choice, else a browser that asks for French — and **never
  moves a crawler**, which has no saved choice and asks for English. The raw
  `site/` folder has no alternates and keeps the in-place switch. Addresses
  carry no trailing slash and no `.html` (`/fr`, `/guide/vipera`, `/privacy`):
  that is what `vercel.json` serves, so it is what a link, a canonical and the
  sitemap say.
- **Every page gets its `<head>` from the builder**: canonical, hreflang
  (en, fr, x-default), `og:url` / `og:locale` / `og:image`, the Twitter card
  and the JSON-LD (the studio, the site and the list of games on the home; a
  `VideoGame` and its breadcrumb on a guide). `sitemap.xml` and `robots.txt`
  are written by the same step. All of it is absolute, on `SITE_URL`
  (`https://newrare.app`), so a preview deployment never claims to be the
  canonical copy. The game builds under `/games/` are `noindex`
  (`X-Robots-Tag`, `vercel.json`): a build has no text, and the page that
  describes a game is its guide.
- **Each game's guide is a page of the site**, `/guide/<slug>` and
  `/fr/guide/<slug>`, plus the index at `/guide` — a hero on the game's own
  desk scene (`-background-desk`, copied as `backdrop.webp`, also the page's
  share image) with its happy face, how it is played, the screenshots, then
  the contents in a column that follows the reader (a bar of chapters on a
  phone) beside every page of the in-game guide as an entry linked by its id
  (`/guide/vipera#armour`): its picture beside the words (above them for a
  panorama, and always on a phone), its text, its table as tiles. One page per game and not one per rule: a rule is two
  sentences, and five hundred thin pages are worth less than twenty-one full
  ones. **Not a word of it is written for the site**:
  `tools/build/gen-guides.mjs` runs the game's web build in a headless Chrome,
  asks it for `Game.guide.chapters()` in each language and writes
  `assets/guide/<slug>/guide.json` — GENERATED, never edited, committed like
  `assets/image/embed/` because the Vercel build has no Chrome. A rule is
  therefore edited in ONE place, the game (`game.js`, `web.copy.fr.strings`,
  the copy desk), and `node tools/update.mjs` re-reads any game whose
  `game.js` or manifest moved (a second apiece; its `--check` is one of the
  gates), so the site follows on its own. The PICTURES — each page's `pic` and
  `node`, shot where the in-game guide draws them, on a transparent ground,
  one file when both languages draw the same thing — are only retaken by
  `make guides [GAME=<slug>]` (`gen-guides.mjs --shoot`): run it when a page is
  added or draws something new. `tools/build/site-guide.mjs` writes the pages;
  the only strings it owns are their chrome ("How to play", "From level 4").
  The site shows every page of a guide, including the ones the game keeps
  locked until their level.
- **A game's page is titled by what people search for, not by its name alone**:
  the manifest's `copy.<lang>.genre` leads the title (60 characters at most),
  the h1, the description (160) and the structured data of `/guide/<slug>`
  (`tools/build/site-guide.mjs`) — nobody who has never met Vipera types
  "Vipera", many type "snake game". The genre says what the game IS, never a
  rival's brand.
- **The pages draw the small icon**, `assets/image/icon/small/<slug>.png` (176
  px, palette, ~25 KB against ~180 KB for the thumb), copied as `icon-s.png`; a
  game without one shows its full thumb. Cut it with the thumb:
  `ffmpeg -i assets/image/icon/thumb/<slug>.png -vf "scale=176:176:flags=lanczos,split[a][b];[a]palettegen=max_colors=255:reserve_transparent=1[p];[b][p]paletteuse=dither=sierra2_4a" assets/image/icon/small/<slug>.png`
- **Game copy lives in `games.js`**, one short tagline and three tags per
  language. Long developer descriptions stay in the root `index.html` gallery.
- **The cards are ordered by creation, newest first**: the first commit that
  touched `games/<slug>/`, newest first, the manifest's `order` breaking a tie
  between games added in the same commit. `gen-catalogues.mjs` reads it from
  git and bakes the order into `games.js` (a game git has never seen counts as
  created now), because the Vercel build clones shallow. Otherwise `order`
  sorts the developer gallery only.
- **The hero is dressed with the games' own characters.** `build-site.mjs` copies
  each game's `assets/image/embed/<slug>-character-happy.webp` to
  `image/games/<slug>/character.webp` and marks `character: true`;
  `initHeroCast()` draws two of them at random on every load and stands them
  either side of the headline. The site owns no artwork of its own, and the pair
  is never hard-coded — thirteen characters over two slots is a different pair
  almost every visit. The layer collapses under 1080px, where the headline needs
  the full width.
- **`node tools/build/build-site.mjs`** assembles `dist/site/`: it runs
  `build.mjs --target=web` first, copies `site/`, then each game's web build to
  `games/<slug>/` and the motor they share to `games/`, then each game's icon and
  screenshots out of `assets/` renumbered `01.jpg`, `02.jpg`… and finally
  rewrites `games.js` with what it actually found. The page therefore never links a missing image, and it
  never ships a playable's install CTA, which from the site would point at the
  site. `site/newrare-website/` is the previous site: excluded from the build,
  kept for reference.
- **The built pages are pre-rendered, for crawlers.** `build-site.mjs` fills
  every empty `data-fr` / `data-en` node with the text of the page's language
  and bakes the cards into `#gamesGrid` with `gameCard()` — run out of
  `site/script.js` itself, so a card has ONE writer. `script.js` rewrites the
  same nodes on load. A hand-written page links another by FILE
  (`index.html#studio`, `privacy.html`, `guide/index.html`) and loads its
  files by relative path; the builder turns the first into the address of the
  page's language and prefixes the second with the way back to the root
  (`<html data-root>`, which `script.js` reads as `ROOT` for every path it
  builds). A card's description is in its markup once and in full:
  the four-line clamp is CSS, and when it overflows (`fitDescs()`, measured)
  the fourth line becomes *Read more*, which lifts that same paragraph over the
  card (`.game.is-open`) — every card keeps one size and no text is copied.
- **`node tools/lab/serve-site.mjs`** is the loop for working on it: it runs that
  same build and serves `dist/site` with reload on save, so what you look at
  locally is what Vercel would publish. Never add a second way to assemble the
  site.
- **Every in-page anchor is scrolled by `initLegal()`** in `script.js`, never by
  the browser: a link whose hash is already in the URL makes the browser do
  nothing at all, and a click landing during a smooth scroll moves the hash
  without moving the page — both read as "the menu needs several clicks". The
  handler preventDefaults, opens a legal panel when the target is one, sets the
  hash with `replaceState` and calls `scrollIntoView` itself. Clearance under
  the sticky nav comes from `scroll-padding-top` on `html` and from nothing
  else: a `scroll-margin-top` on the sections would *add* to it, not replace it.
- **The legal texts are two `<details>` panels** in the `#legal` section,
  `#terms` and `#privacy`; a legal link must point at a panel id, never at a
  closed summary. `privacy.html` carries the same privacy text as a standing
  page because that URL is what goes into the store listings, so **the two
  copies are edited together**.
- **No dead CTA.** A button never points at nowhere — no `href="#"`. An app whose
  store page does not exist yet keeps the same CTA row as a shipped one, written
  as a real disabled `<button>`: same geometry, no colour, inert and announced as
  disabled. Two cards side by side then read as one row of buttons instead of a
  button facing a status pill, which is what the old `chip-soon` did.
- **A game in construction carries `draft: true`** in `site/games.js`: its copy
  stays written and ready, the build holds it back, and deleting the flag
  publishes it. A game with no icon is dropped and *reported* — that is a missing
  asset, not a decision.
- **Capitals come from `upper()` in `script.js`, not from the stylesheet
  alone.** `applyLang` writes every `data-fr` / `data-en` node and, for a node
  the CSS shouts, writes it already in capitals with the accents taken off —
  the hero eyebrow reads STUDIO DE JEUX INDEPENDANT, which
  `text-transform: uppercase` on its own cannot produce. The stylesheet still
  decides WHAT shouts; this only decides HOW.
- **Same anti-dependency discipline as the games**, for a different reason: no
  framework, no CDN, no web font. The site must stay a folder of files anyone can
  open, and it must stay fast on a phone.
- **Analytics is Vercel Web Analytics and nothing else.** `analytics.js` injects
  the collector from the deployment's own origin (`/_vercel/insights/script.js`),
  so there is still one host on the network tab, and it loads nothing at all off
  `newrare.app` — a local copy, a preview, the `vercel.app` twin — nor for the
  robots that run the page in a real Chrome (Google Play's reviews were a good
  part of the "visitors"). Report an event with `track(name, data)`; it is a
  no-op when the collector was never loaded, so no caller checks anything.
  **An event is sent as a PAGE VIEW of a page that does not exist**
  (`/event/play/vipera`, `/event/play-from/yt-vipera`,
  `/event/arrival/yt-vipera`), read in the dashboard's *Pages* panel: Vercel's
  custom events are a Pro feature, shown nowhere on the Hobby plan.
  **A link we post carries `?from=<where>`** (`newrare.app/?from=tiktok`,
  `/guide/vipera?from=yt-vipera`; `utm_source` is read too): `script.js`
  keeps the word for the session, reports one `arrival` event and adds it as
  `source` to every event of the visit, so a play is put down to the post that
  sent it. The games stay clean: nothing is
  injected into them, and what they report (phase 4) they will `postMessage` to
  the page.
- **`vercel.json` owns the deploy**: build command, output directory, headers,
  and one rewrite per standing page (`/privacy`, `/fr/privacy`). Change it
  there, never in the dashboard.
- **The games are played in an iframe** inside a 9:16 modal (`#player`), which is
  how a portrait creative is shown on a desktop screen. The page's own language
  rides along as `?lang=`, so the game's menu is never in the other language.
  Closing it removes the `src` so the loop and the audio stop.

## Conventions

- **Normal case everywhere, capitals by method — the one rule with no
  exception in this repo.** `games/`, `template/`, `packages/`, `site/`, `lab/`
  and `prototype/` all write `"Best score"`, `"Time's up!"`, `"Dernière vie"`:
  lowercase, a capital on the first letter and on a proper noun. A screen that
  reads in capitals got them from `upper()` — the motor's
  ([packages/engine](packages/engine/engine.js)), the site's
  ([site/script.js](site/script.js)) or the lab page's own copy of it — and
  **a capital carries no accent on screen**: DEJA, CA MELANGE, MEILLEURE
  CHAINE — while the source keeps it (`"Ça mélange"`, `"Éclatées"`). Never
  type a word in capitals to get capitals on screen, and never `toUpperCase`,
  which keeps the accent and shouts the `x` of a multiplier. On the site the
  stylesheet stays the one place that says WHAT shouts: `applyLang` reads the
  computed `text-transform`, so a new uppercase rule needs no second list.
- Design resolution is `720×1280` (portrait). **Both canvas and DOM** are
  authored in these units — no `vw`, `vh` or `clamp()` inside `#frame`.
- All timing is in **seconds** (`dt`), not frames.
- State flow: `loading → intro → playing → end`, with a replay link back to
  `playing`. The install CTA must be reachable at all times.
- No `shadowBlur` in per-frame canvas drawing: pre-render sprites once, or fake
  glow with concentric circles.
- Favor readable, well-commented code over cleverness — these files are meant to
  be re-read and forked.

## Definition of done for a new game

- [ ] Opens and plays in a desktop browser and a mobile viewport.
- [ ] Core loop is fun within ~5–20 seconds (playables are short).
- [ ] Intro explains the mechanic in **one sentence** with its key words in
  colour, **and** shows it with an animated demo of the game itself, acted out
  by the shared finger.
- [ ] HUD readable and nothing important under a notch or the CTA bar (test a
  viewport with a Dynamic Island).
- [ ] End screen shows score, stars and stat rows, then the install CTA and the
  replay link.
- [ ] Every CTA calls `Ad.openStore()`.
- [ ] `node tools/update.mjs` passes — the artifact matches its sources, the
  catalogues are current, and every creative is under 5 MB.
- [ ] `node tools/build/build-site.mjs` lists the game (not "skipped") and its card
  reads correctly in `dist/site/index.html`, in both FR and EN.
- [ ] No external requests (check the network tab is empty).
- [ ] No text under its floor (18 / 20 / 20 / 22 design px by case and
  weight, hard constraint 8), on the canvas or in the DOM, on a phone viewport
  — and no screen whose layout broke to get there.
- [ ] Every full-screen effect is a `ScreenFx` preset (or `Overlay.vignette`
  for a free-colour glow): no tint, edge or frame painted over the whole
  screen on the canvas, and `make test` passes.
- [ ] Every word is in its one place: what the player did is `Pop`, an event,
  a refusal or a first-time mechanic is `Notify.say` / `Notify.learn`, a rule
  is a page of `Game.guide` — no message painted on the canvas, no message
  node of the game's own, no lesson card opened on the way into a round.
- [ ] `Game.guide` covers every rule the game has — the basics, each biome or
  band and what it introduces, each object, enemy or special card — with the
  level each first appears on, and every mechanic it introduces is named once
  with `Notify.learn` on its page id.
- [ ] Code and comments in English, and **every string in normal case** — no
  word typed in capitals, no `toUpperCase`; the motor's `upper()` is what
  shouts, and `node tools/lab/scan-text.mjs <slug>` is where the game's copy is
  read back to check it.
