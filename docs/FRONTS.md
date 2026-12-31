# Fronts

A **front** is how a game's home, its level selection and its score screen are
drawn, and the buttons and the navigation between them. A game loads with ONE
front, and **every game loads with the same one, the casual front, without
writing anything**: `DEFAULT_FRONT` in `tools/build/build.mjs`.

| `web.front`          | what it is                                                                                       | where it lives                           |
| -------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| absent or `"casual"` | big labelled buttons, a glass top bar, a board of islets, a ribbon                               | `packages/front-casual/` (its own files) |
| `"village"`          | the web layer's own: the painted hub, the shell's band, the forking map. No game asks for it now | `packages/webshell/village.{js,css}`     |

## One source, and one exception

**What the front looks like is written once**, in
`packages/front-casual/defaults.json` — the settings chosen on triverse: the
look, the top bar, the home, the stages, the end screen. The builder merges a
game's own `web.casual` block over it, field by field (an array is replaced
whole), so a manifest holds only what that game changes, and most hold nothing.

**What a game's board stands on is the map library's record of it**:
`assets/image/map/islets.json` gives each game its theme, its ground, its five
islets in the order of its bands, its summit, its cloud set and its floater
sheets, and `libraryMap` in the builder turns that into `stages.map` (the fog is
the cloud set's, the shade and the turn of the cover are the theme's). A
manifest may still override a field in `web.casual.stages.map`. A game the
library does not list gets its levels as cards (`stages.layout: "cards"`) until
it is listed.

**The home is a second question, `web.home`, and it is the one exception.**

| `web.home`  | the home                                                | the title screen              |
| ----------- | ------------------------------------------------------- | ----------------------------- |
| absent      | the front's own: the round Play and the doors on an arc | never shown (`splash: false`) |
| `"village"` | the painted hub of `web.village`, its houses the doors  | its two seconds, then the hub |

`"village"` changes nothing else: the buttons, the top bar, a room's bar, the
board of islets and the score screen are the casual front's. The options are
the top bar's gear there too, so the corner control the hub raises where no
house is their door is put away. `games/stratideck`, `games/grudgeon` and
`games/foldiers` set it. A game keeps its `web.village` composition in the
manifest whatever its home is — the casual home reads its doors' pictures off
the houses — so switching is that one value. A door of the arc (shop, album,
levels, ranking, daily gift) wears its house only where that house is a
building (a `home*` cut), and the shell's painted piece otherwise. A door of
the rails is the game's own section — a mode, a codex, the barracks' five —
and wears whatever cut the village stood on it, building or object, each mode
its own (`"role": "mode", "mode": "fast"`): no pictogram of the shell says
what a section of one game is. A section the village gave no picture to
(`art: "empty"`, or no house) names its own in `web.casual.menu.pics` — a door,
or `mode:<key>`, to one of the game's cuts (`{ "cards": "joker05" }`), which
wins over the house; with neither it falls back to the shell's piece, then to
a pictogram. `games/pawko`, `games/slipdeck` and `games/parrynormal` name
their codex's picture that way.

How it holds together: `packages/webshell/village.js` steps aside under a
front unless `web.home` is `"village"`; it is loaded before the front, so the
casual front finds `window.__VILLAGE__` already published and then draws no
home (`menu.js` and `toy.js` return), and publishes `__FRONT__.splash` as true
so the shell keeps its title screen.

## Why a front is a package of its own

The two fronts will keep drifting apart, and two designs sharing one stylesheet
and one script break each other. So the rule is physical, not a convention:

- **A front's files reach only the games that load with it.** `FRONTS` in
  `tools/build/build.mjs` lists each package; the single-file builds (itch,
  android) append it after the web layer, and the split site build writes it as
  two more shared files, `front-<name>.<hash>.{css,js}`, linked from the pages
  of the games on that front. The template, which has no manifest, carries
  none.
- **The shell knows no front by name.** It publishes handles; a front is written
  against them. Nothing in `packages/webshell/` says "casual".
- **A front owns no state.** The save, the wallet, the levels, the economy and
  the round are the shell's. A front draws, and asks.

A front name nobody packaged stops the build: it is a typo.

## The contract

What the shell gives a front, and what a front must give back.

| the shell publishes | what a front does with it                                                                                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `window.__VIEW__`   | defines its views, opens cards (`window.__MODAL__`)                                                                                                                                                                          |
| `window.__DOORS__`  | `waiting(role)` the number behind a door, `label(role, h)` its word, `open(role, h)` its tap                                                                                                                                 |
| `window.__LEVELS__` | `info(n)` one level, `landing()` where an arrival lands, `play(n)`, `help()`, `bonus()`, `bands()`, `text`; for a skin with roads of its own, `starsOf(n)` and `skinState()` / `setSkinState(v)`, a slot of the climb's save |
| `window.__MENU__`   | `icon(name)` the shell's pictograms, `text(key)`, `setting(key)`                                                                                                                                                             |
| `window.__META__`   | the wallet's figures, `onChange`                                                                                                                                                                                             |

| a front provides         | why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the view **`village`**   | The home is defined under that name and declared the base view (`VW.base`), so PLAY, the way home, the end screen's first button and ESCAPE lead to it without the shell knowing who drew it.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **`window.__VILLAGE__`** | `active`, `ground`, `open`, `isOpen`, `refresh`, `relabel`, `setLabels` — what `menu.js` and the sheets ask the home. `ground` is the picture the home itself stands on, since a sheet rises over it (the casual front hands over the scene `menu.bg` names), and an optional `groundFit` is how it is laid (`cover`; stretched to the frame otherwise, as the painted hub is).                                                                                                                                                                                                                                                   |
| **`window.__FRONT__`**   | `{ name, map, splash }`. `splash: false` says the home wears the game's logotype itself: the shell then never shows its title screen — the home opens the moment the game has loaded and on every bare return to `intro`, the intro is cloaked (`web-direct`) and ESCAPE stops on the home (`View.root`). The casual front sets it. `map` is optional: `{ build, node, show, open }`, a skin of the level map. `levels.js` resolves it on the map's first open; without it the forking road is drawn. `open(n)`, optional, makes the skin the rule of which levels are open (true, false, or null for a level it does not place). |

Three things a front may re-dress without replacing, because the shell's own
nodes are what the rest of the shell writes to:

- **The wallet band.** Every reward flies into its chips and the end screen is
  paid through it. A front restyles the row and adds nodes of its own; it never
  builds a second band. The casual front shows the STANDING row on the end
  screen too, in place of the shell's transient one, so the bar is the same on
  every screen: the meta layer aims every flight at whichever wallet is on
  screen (`homeOf`), so the coins still land.
- **The end screen.** The motor's and the meta layer's nodes keep their order of
  arrival, so every beat lands as it always did. A front moves them with
  `order`, adds its own nodes around them, and clicks the shell's buttons
  rather than replacing them.
- **The cards.** A front fills the shell's card (`__MODAL__.open`) with its own
  content.

## The casual front

`packages/front-casual/`, one file a screen:

| file              | what it is                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `core.js`         | settings, words, the look, THE BUTTON, and `window.__CZ__`, the handle its own files share           |
| `kit.css`         | the look and the button — ported from `lab/mobile-kit.css`, renamed (`.czb`, `.cz-mt-*`, `.cz-cl-*`) |
| `topbar.{js,css}` | the wallet band as fixed glass buttons: level, coins, tickets, stickers, the gear (below)            |
| `menu.{js,css}`   | the home: a round Play, the doors on an arc                                                          |
| `toy.{js,css}`    | the home's toy: the player's stickers behind the buttons, one plaything a day (below)                |
| `stages.{js,css}` | the levels as cards: a "how to play" card, the bands as cards that open, gold once full, the stars   |
| `board.{js,css}`  | the levels as a BOARD of roads on floating islets, the layout `"board"` picks (below)                |
| `end.{js,css}`    | the score screen: optional ribbon, one card behind the figures, a record seal, confetti, one way on  |
| `boot.js`         | mounts the four, after the shell                                                                     |

What it looks like is `web.casual` — `look`, `menu`, `stages`, `end` — which is
the *Copy settings* of the three lab pages that chose it (`lab/mobile-menu.html`,
`lab/mobile-stages.html`, `lab/mobile-end-screen.html`). One layout per screen is
built: the menu's dock, the end's ribbon card, and for the stages either the
world cards or the board (`stages.layout`).

### The top bar

`web.casual.bar` — `style`, `size`, `plus`, `items` — is the *Copy settings*
of `lab/mobile-navbar.html`, style D · Glass (`"style": "glass"`, the bar's
layout; its material is the motor's button since, below). Every
button is ONE height, `76 × size` design px (triverse 0.84,
64 px), and FIXED: the level is a round button whose xp is a ring inside its
face, the gear
and the house are round, and the three pills — coins, tickets, stickers —
share the rest of the line at fixed weights (the coins the most), so a figure
gaining a digit moves nothing. A figure longer than its pill is set smaller,
never under the 18 px a bold figure may not go under; the pill keeps its
width. The tickets' pill wears the ordinary ticket in front of the super one
and counts the two together. The same row stands over the home, the map,
every room and the score.

The shell's `!` and its DEV pill are not on this line. **The notice log is
the gear's**: while a notice has not been read, the gear wears their count
and a tap opens the log; with nothing unread it opens OPTIONS. The log card
ends on a button to OPTIONS (`__META__.log.foot`), since the gear did not open
them. OPTIONS then
carries two rows of this front's own (`__MENU__.optionRows`, read through
`__META__.log`): *Notifications*, the log read or not, and *Dev* on a local
machine, the door the DEV pill was.

**The house is never on the top bar either**, so the bar is the same line on
every screen. Over a room (a sheet) the way home is the bottom-right button of
the sheet's own bar, in the slot the options held — they are the gear's — and
that bar is dressed in the same material: its pages as pills (the one the
player is on in the game's "go"), the map, help and the house as round
buttons of the top bar's height, at scale 1.
**The pages are hinted** (`topbar.js`, `dots` and `hop`; K · Today + hints of
`lab/view-frame.html`): past two pages only the pill the player is on writes
its name, so a page never opened wears the unseen dot until it is —
`czPages:<slug>` in `Store`, keyed by the room's id and the page's key — and
as a room opens its other pages hop once, one after the other.

**That material is the motor's** (`packages/shell/motor.css`, BUTTON — the
jelly, `--kb-*`; `--cz-gh` in `kit.css` is the bar's height): the level is a
round button whose xp is a ring inside its face, a count is a pill whose piece
hangs off its left end and whose "+" is a small disc of the game's "go", and
a door, Play and a way out are the same jelly (`.cz-mt-jelly`, the look
`defaults.json` ships). Two classes carry it off the bar: `.czb-glass`, a round
button (`cls: "czb-glass"` on `CZ.button`), and `.cz-gpill`, a count with its
piece inside the left end. Every way out of this front that is not Play wears
it:

- **the board of stages** keeps its header for the world and the screen's
  name alone, on the whole line, and carries a foot bar of its own
  (`.czm-bar`, `board.js`): the board's stars and the keys on the left, the
  house in the bottom-right corner, where a room's bar has it. The cards
  layout (`stages.js`) still carries the house and the stars beside its
  title: its foot is the pinned Play.
- **the end screen's way out** is the same round buttons (home, the map,
  the level again) at a thumb's height, and ONE big button beside them: a pill
  of that height in the colour of Play.
- **the round's foot bar** — the stars' pill, the "!" and menu, guide, help
  and options — keeps the shell's size and place (`Layout.foot` is measured on
  it) and takes the material only (`topbar.css`, THE ROUND'S FOOT BAR). It
  has no backdrop blur, which would read the canvas back on every frame.

### The home

- **The daily gift counts down**: once today's is taken, its door wears the
  time to the next one (the shell's clock, so the DEV view moves it), and at
  zero the badge comes back.
- **The album's and the shop's badges are said once.** They are there so a
  player learns the room exists: the album's counts the tickets that pull the
  machine, the shop's the tickets the wallet can pay for, and each is gone for
  good the first time its room is opened. The rule is the shell's
  (`packages/webshell/doors.js`, `MT.visited`), so the painted village follows
  it too; the front keeps no memory of its own.
- **A level's card says how hot it is**: the five flames of the shell's own
  map card (`CZ.flames`, from `LV.info(n).diff`), on the board and the cards.

### The board

`web.casual.stages.layout: "board"` draws the levels as layout F of
`lab/mobile-stages.html` (`board.js`): five boards of roads, one a floating
islet of the shared map library, the summit on a sixth, under a fog that lets
two steps through. A board is TEXT (`MAPS`, `VEILS`) — five levels and a
keep, junctions, a padlock the keep's fall breaks, a door a key opens, a gate
that asks for stars, a boulder broken in three taps, a curiosity, portals, a
gift house, a treasure, a bonus hexagon, and on board 1 a level of world 4
beside a portal.

- **The boards are generated**, from the game's slug and `stages.seed`, by
  `packages/front-casual/boardgen.js` — the same file the lab's layout F
  loads, with its *Map seed*. What each world deals is fixed (`RECIPES`:
  world 1 a rock and a hidden bonus, world 2 a key and its door, a pair of
  portals to the keep and a bridge, world 3 a stars gate and a curiosity,
  world 4 the curiosity over the far level's way in and two bridges, world 5
  the keep on the road out); where it stands is the seed's. Every draw is
  read back against the rules and thrown away if it breaks one:

  - every level, the keep and the way out are reached from the way in
    without breaking a rock or a curiosity, without a bridge, a stars gate
    or a secret — the lock counts as open once the keep is reached, a door
    once its key is;
  - a rock or a curiosity guards a reward on an optional branch, never a
    level or the road on;
  - a portal ends ONE road, and the pair stands three cells apart at least;
  - a bridge is a shortcut between two places already reached, and never
    touches a portal;
  - three stars reveal a reward or lay a bridge, never a level, and a level
    holds one secret at most;
  - the four corners of the grid stay empty (the islet template).

  A save made on another board (an older generator, another seed) is set
  aside by its `sig`, so a change to the rules starts the board afresh.

- **A portal turns.** The painted oval keeps its rim, and the same picture,
  stretched into a circle, masked to the swirl and squashed back, spins over
  it (`vortex` in `board.js`); a portal out of reach is grey and still.

- **A portal's way out is reached through its way in, and by nothing else.**
  The keep or the far level standing past it is no road to it: stars held
  there with the pair never taken (a level started under the dev force, a
  board set aside by its `sig`) leave the orange portal grey and refused, *No
  road leads here yet*. Once the pair is taken it is a door both ways
  (`reach` in `board.js`).

- **The far level waits beside its portal**: on board 1, a portal grey and
  still (`Y`), one dotted road, and the level itself, numbered, out of reach —
  nothing more is said. Its way in is the portal under the curiosity of board
  4: breaking it lifts the veil (`VEILS`), and taking it lands on `Y`, which
  turns and colours; the road then leads to the level. Both lift the cloud
  over them as soon as they show. The lab draws it without `Y`, standing in
  its own portal (`make(…, { farPortal: false })`).

- **The board is the rule of which levels open.** It publishes `map.open(n)`,
  which `levels.js` reads before its own forking road (`isOpen`), so PLAY on
  the home, NEXT, the ranking and the map all ask the same roads.

- **What the player did on it is the climb's**, kept through
  `skinState` / `setSkinState` in `prog:<slug>` and erased with the stars:
  what was broken, opened or carried, the secrets told, the stars each level
  was last SHOWN with, the fly-over seen.

- **The pawn comes to what was tapped.** The camera stays on the place
  tapped — it is on screen, it is what the player is looking at — and the
  pawn walks there along the roads: the part of the road off screen is
  skipped, the pawn enters at the edge the road comes in by and walks the
  rest at a constant speed, never more than 1.1 s of it; it lands with a hop
  and a breath, and only then does the level's card open, a chest pay or a
  portal fire (`walk` in `board.js`). A pair of portals the player has
  already been through is a road too: the pawn walks to the way in, sinks
  into it, rises out of the other one and walks on — each part seen only
  where it is on screen. A place with no road to it is landed on — never
  answered from where the pawn stands.

- **A level's round is the trip.** Its card is the shell's; the board answers
  on the way back: the stars a level earned since it was last shown pop, the
  fog steps back, a secret plays its effect large on a dimmed board, three
  plain stars pay a gold pulse. On the end screen, a won level's NEXT is the
  map for that reason (`end.js`).

- **Rewards are the shell's**: a gift house pays a gift box
  (`Meta.randomReward`), a treasure a rich one, the bonus hexagon a ticket, a
  plain three-star pulse a tenth of a ticket in coins, each flown into the
  wallet (`Meta.fx`). A key is the board's own.

- **Words are notices** (`Notify.say`): a road refused says why, a secret says
  what it did.

- **The pictures** are named in `stages.map` (theme, ground, five islets, the
  summit, the cloud set and its size, the floater sheets and theirs) and
  shipped by the builder as `CONFIG.mapArt`, with each islet's bare ground
  (`assets/image/map/zones.json`) as `CONFIG.mapZones`: every band's grid is
  fitted into that ground so no level stands on the decor. Web target only,
  and only for this layout.

- **The pieces take the room their islet gives** (`fit` in `board.js`): the
  biggest size that fits wins, from 145% of the 64 px tile down to 82%, and
  only then the widest spacing. At each size a strict fit comes first, then
  one that lets the rim of a piece reach half a zone cell (18 px) past the
  bare ground. The middle of a piece and its roads always stay on the bare
  ground. A size above 100% is searched on a coarser grid, so the fit costs
  a few tens of milliseconds the first time the map opens.

- **A moving board is a few pictures sliding.** The parallax of the ground and
  of what sails past runs on a scroll timeline (`czm-par` in `board.css`), and
  nothing is written on a scroll event; a browser without scroll timelines
  moves the same layers from the scroll event with transforms. What a phone's
  GPU pays for is a SURFACE drawn apart and laid back on the screen, on every
  frame: a filter, a mask, a rounded clip or an opacity over something
  animated. The board used to ask for seventeen of them with twenty levels
  cleared, more with every gold tile, and a fast scroll fell to a few frames a
  second. The rules that keep it at one or two:

  - no `filter`, mask or `clip-path` on or around anything animated. A tile's
    shadow is its own shape again under it (`::before`), an islet's is a small
    canvas drawn once (`shadow` in `board.js`);
  - a LAYER drifts, never a picture: two for the cover, three behind the
    islets, three in front. They hold still while the board moves
    (`czm-moving`);
  - what is animated on the tiles (the spark, the portal's swirl, the gleam of
    the gold ones) stands over them in layers of its own, so the tiles are one
    picture. The gleam exists only at rest, on the gold tiles on screen
    (`gleam`);
  - a fog cell is made once and lifted once, never rewritten by `draw`;
  - what the board covers (the home, the round's canvas, the end screen) is
    hidden while it is up.

  `node tools/lab/bench-board.mjs [slug] [--stars=N] [--glide]` throws the
  board up and down in a headless Chrome and prints those numbers (`passes`,
  `layers`, `raster`, `main`); run it after any change here.

- `stages.board` is the lab's *Board* row: `intro` (the fly-over, once),
  `hint` (the spark on a level holding a secret), `plain`, `fx`, `camera`,
  `speed`, `fog`. A level always opens its card (the lab's `tap`), and the
  round is the curtain (`trip`).

### The toy of the home

Behind the buttons of the home runs something useless to fiddle with
(`toy.js`, tried in the *Toy* section of `lab/mobile-menu.html`). It changes
no menu and no round and never takes a door's tap: the buttons are colliders,
and what a hit does to one is an animation added on top of its own transform.

- **The collection feeds it.** The objects are the stickers the player owns
  and no other. Every visit opens on ONE (`start`, 1) and the rest of the
  collection walks in out of the album's own door, one more for every
  `every` (15 s) the player leaves the screen alone — a tap starts the wait
  again — up to `max` (14), and none once the album has nothing more to give;
  a sticker just won jumps that queue and arrives ringed in gold. An empty
  album is an empty home.
- **One background toy a day, picked by the game**: bouncers, a ball pit,
  bubbles, an orbit around the character, a board the player dresses (a tap
  sticks the next sticker, a drag moves it, a tap on it peels it off; kept in
  `toy:<slug>` and shown on the board's days). Five days are the five toys in
  an order drawn for that stretch, never the same two days running, read off
  the shell's clock — so a day moved in the DEV view is a toy changed.
  `?toy=<name>` pins one for a load (`none` too), `pick` pins one for good,
  and the DEV view lists *Menu toy, the next one* and *Menu toy, shake*.
- **The extras are there every day**: the character answers a poke, sulks
  after five and falls asleep as the shadow of its SAD picture, the one at
  rest (`sleep`, 20 s untouched); one
  sticker peeks from behind a button; a held finger draws the objects in; a
  finger leaves a trail; Play hops when nobody touches anything.
- **The wallet lets go of what it holds, on the home only.** A tap on the
  coins or on the tickets lets one out — a coin bounces, a ticket falls like
  a sheet of paper — and the figure goes down as it leaves and back up as it
  comes home. Nothing is spent: the figure is the save's minus what is in the
  air, and everything is put back the moment the home is left, a card opens
  or the wallet really changes. Everywhere else those two chips are the doors
  they always were, and the `+` is the shop on the home too.
- **It is quiet.** Its sounds are the house kit's (`Sound.ui`), and a blow on
  a button is only heard while the player is the one stirring things.
- **It only turns while the home is the screen**: no frame is asked for under
  a room, a card or a round.

`web.casual.menu.toy` is optional: `false` turns it off, an object retunes it
(`pick`, `start`, `every`, `max`, `sleep`, and one switch a piece —
`poke`, `wallet`, `peek`, `magnet`, `trail`, `hop`, `shake`).

Traps this front has already met:

- **`.pop` and `.mt-` are taken.** `.pop` is the motor's callout class and
  carries a transform; `.mt-` is the meta layer's prefix. Every class here
  starts with `cz`.
- **A node added to `#screen-end` is placed inline.** The motor gives every
  child of that screen a place in the column by a selector no class outweighs.
- **A first frame can be stamped before the loop was woken.** The toy's `dt`
  is clamped to zero or more: a negative one skipped the collider read and
  every position went to NaN.
- **A card made of the figures' own backgrounds animates in pieces.** The motor
  pops and scales each figure on its beat; the card is one node behind them,
  measured off them.

## Adding a front

1. Create `packages/front-<name>/` and list its files in `FRONTS`, with a
   `defaults.json` if its look is to be written once.
1. Guard the first file on `CONFIG.web.front === "<name>"` (the builder writes
   the resolved name there, the default included).
1. Provide the three things of the contract above.
1. Run the view contract on a game that wears it: `make test GAME=<slug>`.
