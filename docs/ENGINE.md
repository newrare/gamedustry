# The Playable Motor

Every playable in this repo is the **same shell with a different game module**.
That shell — the *motor* — lives in
[`template/game-template.html`](../template/game-template.html) and is the
default starting point for any new concept.

A playable always needs the same things, so the motor owns them:

| Layer          | What it is                                                                                                                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frame**      | A portrait 720×1280 design space, scaled to any screen and grown taller to fill a tall phone, up to 9:21 by default (`CONFIG.designHeightMax`, see `view`). Canvas *and* DOM overlays share those coordinates.                                                             |
| **Intro**      | Logo, title, one-line pitch, an **animated how-to-play demo**, start button.                                                                                                                                                                                               |
| **HUD**        | Top band: big animated score, timer, two free slots. Kept clear of notches and camera cut-outs.                                                                                                                                                                            |
| **Overlay**    | The dramatic edge glow over the game view, and the host of the Pop layer.                                                                                                                                                                                                  |
| **ScreenFx**   | Full-screen effects called by name — a hit, danger, a bonus, a freeze, a sunburst, speed lines, a painted frame — over the canvas and under the HUD.                                                                                                                       |
| **Pop**        | Comic / manga callouts over the game view: what the player just DID — score gains, combo milestones, hero beats, a mistake as it happens.                                                                                                                                  |
| **Notify**     | What HAPPENED to the player, on every screen: an event they did not make, an input refused, a record, a mechanic met the first time, anything said on a menu. A chip pinned top-right.                                                                                     |
| **CTA bar**    | Bottom band with the install button, visible during the whole round, lifted above the home indicator.                                                                                                                                                                      |
| **Fx**         | Canvas juice: particles, rings, screen shake, colour flash, hit-stop.                                                                                                                                                                                                      |
| **End screen** | A list of beats: the character behind the column, the title stamped, the score popping and counting up, the three stars on a podium (the third in the middle, and bigger) and the stat rows as a receipt on one 500 ms grid, then the install CTA and a small replay link. |
| **Ad glue**    | MRAID readiness, pause when not viewable, one `Ad.openStore()` for every CTA.                                                                                                                                                                                              |

**A new game writes `CONFIG`, `ASSETS` and the `Game` module. Nothing else.**

## Coordinate system

- The creative is authored at **720 × 1280 design pixels** (portrait, fixed).
- `#frame` is a 720×1280 block scaled with a CSS transform, so **all DOM
  overlays are written in design pixels too** — never `vw`, `vh` or `clamp()`
  inside the frame.
- The canvas renders in the same units: `ctx` is pre-transformed, so
  `ctx.fillRect(0, 0, 720, 1280)` always fills the screen.
- `Input` converts pointer events back into design pixels.

```
        720 design px
   ┌────────────────────┐  ← device notch / status bar  (view.insetTop)
   │   HUD  (hudHeight) │
   ├────────────────────┤  ← Layout.top
   │                    │
   │    gameplay area   │    Layout.left / right / w / h / cx / cy
   │                    │
   ├────────────────────┤  ← Layout.bottom
   │ CTA bar (ctaHeight)│    (zero on web/android — safePad holds the edge)
   └────────────────────┘  ← home indicator (view.insetBottom)
```

### `view`

| Field                           | Meaning                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `view.w`, `view.h`              | Design size: 720 × 1280, or 720 × up to 1680 (`CONFIG.designHeightMax`) on a screen taller than 9:16 (below).                                                                                                            |
| `view.scale`                    | design px → screen px factor.                                                                                                                                                                                            |
| `view.dpr`                      | design px → **device** px: what a canvas backing store must be sized in, `scale × devicePixelRatio` clamped to [1, 2]. Use it for a cached canvas instead of reading `devicePixelRatio`, which over-renders (see below). |
| `view.insetTop` / `insetBottom` | Design pixels eaten by the notch / home indicator, **after** the letterbox bars are taken into account.                                                                                                                  |

#### The tall frame — `CONFIG.designHeightMax`

A phone is 9:19.5 to 9:21, and a 720×1280 frame fitted to its width leaves an
empty band above and below — which a store app in full screen shows as two
strips. So the frame GROWS instead, in every game and on every target (a
portal like Poki asks for the whole screen, a store app has it): the cap is
`TALL_MAX` in `packages/engine/engine.js`, 1680, i.e. 9:21, and a game may
name its own `designHeightMax` — `1280` is the way back to the letterbox, for a
world that cannot spread. Growing means: the width stays 720, the scale is the same in both
axes — nothing is ever stretched — and `view.h` becomes what the screen's
ratio asks for, between 1280 and the cap. `Layout` follows, so everything
anchored on it (the HUD at the top, the foot bar at the bottom, a world
centred on `Layout.cy`) spreads into the new room; a screen wider than 9:16
(a desk, a tablet, the site's 9:16 modal) still gets exactly 1280.

What it asks of a game: nothing typed as 1280 — `view.h`, `Layout` and
`--frame-h` instead — and caches rebuilt in `onResize`. A world painted at
720×1280 that cannot spread fills the extra room itself: holepocalypse lays a
strip of its own fairway under the tee box (`render`). The stylesheet reads
the height as `--frame-h`; `--frame-dy` (half the added height) is for a layer
composed in the 1280 space that must stay centred, and `--frame-k` (the ratio
of the two heights, unitless) for one that is stretched instead. The village
is that one: its hub is painted for 720×1280 with every house on an island of
it, so the picture, the feet, the halos and the houses are stretched together
by `--frame-k`, and the words on them (names, badges) are placed but never
stretched (`packages/webshell/village.{js,css}`). The android target hides the
system bars so the WebView has the whole screen to grow into
(`patchMainActivity`, `tools/publish/gen-native.mjs`).

### `Layout`

The rectangle gameplay may safely use: below the HUD, above the CTA bar, clear
of the device insets and never closer to the glass than the house margin.
Recomputed on every resize and orientation change.

```js
Layout.top, Layout.bottom, Layout.left, Layout.right   // edges
Layout.w, Layout.h, Layout.cx, Layout.cy               // size + centre
```

**Author gameplay against `Layout`, never against hard-coded y values.** That is
what keeps the score, timer and CTA from being covered by a bubble grid or a
bouncing ball — and what keeps the HUD out from under a camera cut-out.

#### The house margin — `CONFIG.layout.safePad`

**26 design px, on all four edges, and it is a FLOOR rather than an addition.**
A band that already reserves more keeps exactly what it reserved, so a playable
— HUD 150, CTA bar 112 — is untouched by it. 26 is not a new number: it is the
HUD band's own side padding, the web shell's two round controls (`#web-ctls`)
and the level map's footer, i.e. what the rest of the motor was already using.

The edge it actually bites is the **bottom of the web and android builds**.
`packages/platform/web.js` zeroes `ctaHeight` — the CTA bar's band goes back to
the play area — and `Layout.bottom` then fell on the last row of the frame, so
every instrument a game anchors there was printed against the glass: the shield
rail and the km/h readout of `games/arcider`, the hand label of
`games/slipdeck`, the spin gauge of `games/spinshock`, the launcher of
`games/blight`, the emitter of `games/echomaze`.

`Pop.show` and `Pop.text` answer to it too — a callout is clamped inside
`Layout`, and a floating value over an entity at the edge of the band is pulled
back in (measured once, when it is pushed).

A game may raise it (`layout: { …, safePad: 40 }`); nothing lowers it below
zero. **It is not a clip rect**: a world that is meant to bleed off an edge — a
lava lake, a scrolling lane, an expanding shockwave — is drawn outside `Layout`
and always was. The rule is about what the player has to READ or TOUCH.

#### The foot bar is the shell's — `Layout.foot`

On the **web** target a round carries ONE bar along the bottom edge, the same
in every game, 62 design px tall on the 26 px house margin:

```
[stars / objective] [!]                  [menu] [guide] [help] [options]
```

| end   | what sits there                       | whose it is                                            |
| ----- | ------------------------------------- | ------------------------------------------------------ |
| left  | the level number + stars, the "!" log | `packages/webshell/levels.css`, `meta.css`             |
| right | MENU / GUIDE / HELP / OPTIONS         | `packages/webshell/view.css` (THE FOOT BAR), `menu.js` |

**One height, one gap, the whole width.** The pill, the "!" and every button
are the same 62 px, any two neighbours stand one gap apart (`--foot-gap`, 14)
— the pill and the first button included — and the pill is the row's spring:
it takes the width the others leave (`--foot-pill`, `layFoot` in
`packages/webshell/view.js`), so the row ends on both margins with four
controls or three, the "!" up or not yet. The whole row is then scaled as one
(`--foot-k`, up to ×1.4), and a star landing punches the pill ON that scale.

It takes no band out of `Layout`, so the world still runs under it and a game
**draws** through it as it always did — and **anchors no instrument and no
word** in it. `Layout.foot` is the line an instrument stops at: the bar's top
plus a breath of 12 (`CONFIG.layout.footHeight = 100`, written by
`packages/platform/web.js` and `capacitor.js`), and plain `Layout.bottom` on a
playable, whose CTA band is taller. A cannon, a launcher, a queue of shots is
anchored on `Layout.foot` (`games/echomaze`, `games/blight`,
`games/holepocalypse`); `games/arcider` moved its shield rail and km/h to the
right flank, and `games/slipdeck` / `games/bridgessa` stop their table above
the bar with their own `WEB_FOOT`. Nothing moves the bar: there is no SKIN
escape. See [LEVELS.md](LEVELS.md).

## Screen flow

```
loading ──► intro ──► playing ──► end ──┐
                        ▲               │  "Replay the demo"
                        └───────────────┘
```

- `setState(name)` toggles the screens and shows the HUD + CTA bar only while
  `playing`.
- `startGame()` unlocks audio, resets Fx/Overlay/Game/Round and starts the loop.
  It is bound to both the intro button and the end-screen replay link. Every
  round then opens on its **entrance** — the ground, the world's elements one
  by one, the HUD — before the clock starts (see [`Enter`](#enter--the-rounds-entrance)).
- `endRound(result)` is the single exit from a round (see below).
- `onState(fn)` registers a listener called on every change. The motor itself
  never uses it; it is how a target bolted on top learns the screen moved — the
  `web` front end repaints its menu scene on every entry into `intro`.

### Muting, and the three switches a finished game needs

A playable is a 20-second creative and mutes nothing. A **web** build is a game
someone opens on purpose, so it carries an OPTIONS panel, and the motor owns
the three switches it flips:

| switch              | what it gates                                            |
| ------------------- | -------------------------------------------------------- |
| `Sound.setMuted(v)` | `beep` and `clip` — therefore `arp` and `cue` as well    |
| `Music.setMuted(v)` | `start`, and it tears down a bed that is already playing |
| `Pop.setEnabled(v)` | `Pop.show` returns `null`, and the layer is cleared      |

All three default to on/unmuted, so a game reads exactly the same in a
playable. The persistence and the panel itself belong to
`packages/webshell` — the motor holds the state, not the preference.

### Playing with the keyboard

Playables ship to phones, but they are authored and reviewed on a desktop. The
motor therefore maps the keyboard onto the two gestures it can fake:

| State     | SPACE does                                                          | ← / → (or A / D) do                      |
| --------- | ------------------------------------------------------------------- | ---------------------------------------- |
| `intro`   | `startGame()`                                                       | nothing                                  |
| `playing` | `Input.at("down"/"up", Layout.cx, Layout.cy)` — a tap at the centre | `Input.swipe(-1 / +1)` — a lateral flick |
| `end`     | replays, once the replay link has appeared                          | nothing                                  |

Each fallback is wired for the mechanic it fits, read off `CONFIG.intro.demo`:

- **SPACE as a tap** — `tap` and `hold` games. A game that reads the pointer
  position (`aim`, `drag`, `swipe`) still gets start and replay, but no
  synthetic tap, because a fixed point would be meaningless.
- **Arrows as a swipe** — `swipe` games. `Input.swipe(dir, dist)` fires a whole
  `down` → `move` → `up` gesture from `Layout.cx/cy`, `dist` design px to the
  side (150 by default), so the game reads the keyboard through the very same
  handlers as a finger and never grows a second input path. Auto-repeat is
  ignored: one press is one flick. UP (or W) is an upward flick,
  `Input.swipe("up")`, for a game that sets `CONFIG.swipeUp = true`
  (`games/triverse`, whose flick up is the jump), and DOWN (or S) a downward
  one, `Input.swipe("down")`, behind `CONFIG.swipeDown = true`
  (`games/gelatile`, whose board slides four ways) — both opt-in, because a
  game that never reads a vertical flick would take it for a tap. The intro's
  key legend adds the arrows each flag binds.

`CONFIG.keyboard = false` turns both off. Keys are consumed with
`preventDefault()`, so they never scroll the host page nor re-click a focused
button.

## CONFIG reference

```js
var CONFIG = {
  title:   "GAME TITLE",                  // intro title + tracking
  tagline: "One line…<br>…max two.",      // intro pitch (HTML allowed)
  gameSeconds: 20,                        // round clock; 0 = endless

  storeUrl: { ios:"…", android:"…", fallback:"…" },

  designWidth: 720, designHeight: 1280,
  bg: "#0a0a1c",

  // Bands the motor reserves; Layout is derived from these + safe-area insets,
  // floored by the house margin (safePad, 26 by default — see `Layout`).
  layout: { hudHeight: 150, ctaHeight: 112, sideMargin: 30 },

  // logo   : key in ASSETS.images (null = text-only intro). A game with a
  //          logotype in assets/image/embed/ ignores this: the drawn title replaces
  //          both the icon and #intro-title — see `CONFIG.art` below.
  // demo   : tap | hold | drag | swipe | aim
  // caption: one short line under the demo
  intro: { logo: "logo", demo: "tap", caption: "TAP to hit the target" },

  // NOT authored here. `art` is injected by tools/build/build.mjs from
  // assets/image/embed/<slug>-*.webp — see `CONFIG.art` below.
  // art: { backgroundPhone, backgroundDesk, title, characterSad|Neutral|Happy },

  // Put the painted scene behind the ROUND too, not just behind the intro and
  // the end screen. Off by default; a game that opts in must stop painting its
  // own opaque ground — see `Art.scene()` under `CONFIG.art`.
  sceneArt: false,

  // Desktop SPACE + arrow keys — see "Playing with the keyboard".
  keyboard: true,

  hud: { score: true, timer: true },

  // Background bed. bpm / beatOffset / loopBeats are only needed by a game
  // played on the beat — see `Music` and `Beat`.
  music: { volume: 0.10, fade: 2.0 },

  // Every piece of user-facing copy, in one place.
  copy: {
    start:"Tap to play", ctaBar:"Install now", ctaEnd:"Play the full game",
    replay:"Replay the demo", scoreLabel:"Score", timeLabel:"Time",
    endScore:"Final score", gameOver:"Game over", timeUp:"Time's up!"
  },

  // …then your own tunables: speeds, spawn rates, tolerances, palettes.
};
```

## The `Game` contract

```js
var Game = (function () {
  function reset()  { /* required — build a fresh round            */ }
  function update(dt) { /* required — advance the sim, dt in seconds */ }
  function render() { /* required — draw the world in design px     */ }

  function onDown(p) {}   // optional — p = {x, y} in design px, t: when the finger landed (ms)
  function onMove(p) {}   // optional
  function onUp(p)   {}   // optional
  function onTimeUp(){}   // optional — the round clock hit zero
  function onResize(){}   // optional — Layout changed (rebuild caches)

  return { reset:reset, update:update, render:render, onDown:onDown,
           onTimeUp:onTimeUp, onResize:onResize };
})();
```

Ending a round — the only way:

```js
endRound({
  title:   "Game over",          // defaults to CONFIG.copy.gameOver
  variant: "" | "win" | "perfect",
  score:   score,                // defaults to the HUD score
  stars:   2,                    // 0..3 — omit to hide the star row
  rows: [                        // stat rows, cascade in, numbers count up
    { label:"Hits",       value: 23 },
    { label:"Max combo",  value: 9,  grade:"accent" },
    { label:"Best score", value: 1840, grade:"gold" }
  ],
  levelScore: 1200,              // optional: what a level's objective measures,
                                 //   when the score is not it (web target only)
  track: { /* extra analytics payload */ }
});
```

Row grades: `gold` (trophy treatment: shine sweep + twinkling sparks), `accent`,
`good`, `warn`, `bad`, or omitted for neutral. `value` may be a string, in which
case it is written as-is instead of counted up.

`endRound` stops the loop, stores the best score, switches to the end screen and
plays the reveal. It is idempotent — calling it twice does nothing the second
time.

**`onResult(fn)` is a filter over that object**, run once the score is settled
and before anything is stored, so a layer bolted on top of the shell may rewrite
the title, the stars and the rows. The motor registers none and a playable ships
an empty list; the web target's level map is the one user, which is how a level's
objective replaces a game's own `score >= 1800 ? 3 : …` thresholds without a line
changing in any `game.js` (see [LEVELS.md](LEVELS.md)).

**`onOutro(fn)` holds the frame between the two.** A round used to cut straight
from its last frame to the end screen, and the one thing that cannot be played
on either side of that cut is the world reacting to how the round went: slow
motion is `Loop.rate`, so it needs a loop still turning, and the end screen has
none. A hook registered here is handed the finished result and a `done`: the
clock is already stopped, the loop is left running, and the end screen waits.
The motor registers none — a playable keeps the cut it always had. Hooks run in
the order they were registered, each handed the next as its `done`: the web
target's level layer first (a missed objective burns, three stars hold the
slow motion under their callout; see [LEVELS.md](LEVELS.md)), then the army layer's prisoner offer (see
[ARMY.md](ARMY.md)). For as long as the outro plays the state
is still `"playing"`, so `endRound` guards itself against a game that ends the
same round twice.

**`onReveal(fn)` holds the end screen's way out.** The reveal ends on the beat
where the CTA lands; a hook registered here is called on that beat with the
result and a `done`, and the CTA, the replay link — and with them the SPACE that
replays — wait for it. Hooks chain in registration order, like the outro's. The
motor registers none, so a playable lands its CTA on the beat it always did.
The web target's meta layer is the one user: on a level's first perfect round,
or a round the map owes a sticker for, the three stars become three gift boxes
and the stickers are handed over on the screen itself, and the way out arrives
once they have flown home (see [META.md](META.md)). A `done` answered after the
player has left the screen lights nothing.

The reveal scores itself through the **house sound kit** — `Sound.ui("score")`
(the count-up landing), `Sound.ui("star")` (one per star, pitched up by
`STAR_RATE`) and `Sound.ui("tick")` (the stat-row tick) — which the builder
injects into every game, so no game embeds them and all of them sound the same
there. See [Sound.ui](#soundui--the-house-sound-kit) below.

### `Sound.ui` — the house sound kit

What the SHELL sounds like is not a game's to choose: the end screen, the menu,
the map, the album, the shop, the daily road and the barracks all play
`Sound.ui(role, vol, rate)`, and a **role** is what a moment means —

| role     | the moment                                                       |
| -------- | ---------------------------------------------------------------- |
| `tap`    | a tab, a filter, a carousel step, a card picked or put back      |
| `open`   | a card or a view opens — played by the view system, never called |
| `close`  | a card or a view goes — same                                     |
| `deny`   | refused, locked, missed                                          |
| `tick`   | a light step of a ladder: an end-screen row, a bet, a sum        |
| `coin`   | one coin landing in the wallet, pitched up the cascade           |
| `score`  | the end screen's score lands                                     |
| `star`   | one star, pitched up the three                                   |
| `gain`   | something lands in the wallet                                    |
| `buy`    | a purchase goes through                                          |
| `draw`   | the sticker machine is shaken                                    |
| `reward` | the big reveal: a new sticker, a gift, a level up, a third star  |
| `win`    | the camp's good news                                             |
| `fail`   | the bad news: an objective missed, a mission lost, a wound       |

Each role holds one to three takes, cut out of `assets/audio/sfx/` and
**levelled to one loudness** by `tools/lab/cut-kit.mjs` from
`assets/audio/kit/kit.json` — so `vol` at a call site is MIX, never a correction
of a file. The builder injects them as `ASSETS.sounds["kit-<role>-<n>"]` with
`CONFIG.kit[id] = { key, n }` — the id is the role's name for a shell
role (`tap`), `role/variant` for a gameplay one: a playable carries the end
screen's three shell roles (`kit.playable`), the web target all of the shell's,
and every build of a game the gameplay variants its manifest maps. Two takes never play twice
in a row, and nothing is detuned at random: a take plays as it was cut, its
pitch included, and the only `rate` on top is the caller's — for a ladder
(`star`, `tick`, `coin`) it is the melody.

`open` and `close` are the view system's doors (`packages/webshell/view.js`
plays them on every card and every view) and they are the quietest thing there
is: deferred to the end of the task, replaced by any other role played in it —
a reward card says `reward`, not `open, reward` — merged into one when a stack
is peeled, and silent on the floor (a round starting). A role with no take
falls back to a synthesized beep. The kit is chosen by ear at `make events` →
`/kit` (`lab/sound-kit.html`).

**A game reaches the kit through its manifest, not its code.** The kit holds a
second group of roles, for GAMEPLAY —

| role     | the moment                                                        |
| -------- | ----------------------------------------------------------------- |
| `pickup` | a collectible taken, pitched up the chain                         |
| `bonus`  | a rare, valuable pickup                                           |
| `combo`  | a combo, a streak or a climb crosses a step                       |
| `power`  | a power-up taken: a multiplier, a shield                          |
| `malus`  | points lost, a chain broken                                       |
| `crash`  | a life lost — and, pitched up, a hit shrugged off                 |
| `move`   | the player moves: a lane, a swipe, a flick                        |
| `launch` | something leaves the player's hand: a shot, a throw, a jump       |
| `hit`    | a contact that scores: a brick, a peg, a target struck            |
| `bounce` | a contact that scores nothing: a wall, the ground, a rebound      |
| `burst`  | something breaks open and pays: a cluster, a bomb, a line         |
| `toggle` | a mechanism turns: a switch, a gate, a detent, a portal           |
| `card`   | a card dealt, picked up, placed, kept or turned over              |
| `miss`   | an action that came to nothing: a shot wasted, a wave into air    |
| `warn`   | something is running out: the clock, the battery, the last cards  |
| `world`  | the world acts on its own: a trap, a geyser, the lights going out |
| `goal`   | the objective reached: the board cleared, the way out, the flag   |
| `defeat` | the round is lost: out of pulses, the army spent                  |

— and a crash in one game is not a crash in another, so a gameplay role holds
named **variants** (`crash/explosion`, `crash/glass`), each with its own takes,
where a shell role holds one, `default`. **The variant is the one place a sound
is shaped** — the file, the cut, the tail and the pitch (`rate` on a take, baked
into the file) — so it sounds the same in every game that plays it, and a sound
that should sound different is another variant. `manifest.json` maps each
key a game already plays to ONE variant:
`"sfx": { "gem": "pickup/glass", "crash": "crash/explosion" }` (the events
bench's kit selector writes it). The builder injects that as `CONFIG.sfx` and
ships the mapped variants — and only those — in every build of that game, and
`Sound.clip("gem", vol, rate)` then plays the variant: the game's line, its
volume and its pitch do not change. The takes inside a variant are
interchangeable, alternated so a sound heard twenty times does not repeat; a
different sound is a different variant, never another take. A mapped key must no longer be embedded in
`ASSETS.sounds` — the build refuses one that is, since those bytes would never
play. Every key of every game is mapped today, its variant cut to the file and the
length its clip had. A sound built by hand rather than cut — `echomaze`'s
`map`, an echo train — enters `assets/audio/sfx/` as its own file
(`tone-high-echo-01`, declared in `sources.tsv`) and is a take like any
other (`pickup/echotrain`). The events bench names
any key still outside the kit in its header (*without a role*).

It is **a list of beats**, `BEATS` in `EndScreen`, chosen in
`lab/end-screen.html` (preset `G · Chosen`): each beat starts after the end of
the active one above it, or with its start, plus a delay, and a beat with
nothing to do on this round (no rows, no stars, no character art) is skipped —
so a fifth stat row moves everything under it by one step instead of
overlapping it. The character rises alone (1 s), the title is stamped (0.6 s),
the score pops 100 ms into it and counts up (0.91 s), then the stars and the
rows step together on a 500 ms grid — **an empty star pops too**, dim and
quiet, so the row lasts the same whatever the round scored — and the way out
rises one control every 100 ms. The score lands on a punch (a kick of the
screen and a white flash), a star lands on glitter and a lost round rains
(`Confetti.glitter` / `Confetti.rain`, drawn on a canvas in front of the
words). A layer above the motor adds its own beats to the same list with
`onEndBeat(id, { applies, count, play })` — the web target's coins line,
cascade, offer and gift boxes — and `onReveal` still holds the way out.

### If the clock should not end the round

Implement `onTimeUp()` and do something else. Chainring counts its last ten
rings down as the clock runs out and deals none after them, and the round is
over once the ball, with nothing left to bounce on, has fallen off the frame:

```js
function onTimeUp() {}   // the run ends when the ball has left the frame (update)
```

Without `onTimeUp`, the motor ends the round with `CONFIG.copy.timeUp`.

### If the round stops for a choice

Implement `held()` and answer true while the choice is open: the frame skips
`Round.tick` and `Game.update` (the world and the clock wait) and keeps `Fx`,
`Pop` and the `HUD` turning, and `render()` still draws the frozen world under
the game's own card. It is the game's and not `Loop.pause`, so a tab coming
back, or a shell card opening and closing over the round, cannot let the round
run on under the choice. `games/gearball` is the reference: an electric marble
on a charged socket deals two upgrade cards, and `held()` is true until one is
taken.

## Frame pipeline

The bootstrap drives every frame, so a game only draws its own world:

```js
frameUpdate(dt):
  if (Enter.active()) { Enter.update(dt); return; } // the entrance holds it all
  Beat.update(dt)                                  // musical clock — music
  if (Game.held && Game.held()) { Fx/Pop/HUD tick; return; }   // a choice holds it
  if (Fx.frozen(dt)) { Fx.update(dt); return; }    // does not hit-stop
  Round.tick(dt)                                   // clock + HUD timer
  Game.update(dt)
  Fx.update(dt)
  Pop.tick(dt)                                     // Pop's canvas half
  HUD.tick(dt)                                     // eases the score counter

frameRender():
  Enter.frame()   // the entrance counts this frame's elements
  Fx.begin()      // screen-shake transform
  Game.render()   // background + world
  Fx.render()     // particles and rings on top of the world
  Pop.canvas()    // Pop.text, inside the shake with the rest
  Fx.end()
  Fx.post()       // full-frame colour flash, unshaken
```

## Module reference

### `HUD`

```js
HUD.setScore(v)          // set the target; the display eases toward it
HUD.setScoreNow(v)       // set instantly (use in reset())
HUD.punch(color)         // bump animation + brief colour tint on a gain
HUD.setLeft(text, label, cls)    // left pill  ("x7" / "Combo" → COMBO)
HUD.setRight(text, label, cls)   // right pill (the timer uses it)
HUD.setTime(seconds)     // called by Round; turns red under 5 s
HUD.score()              // current target score
```

`cls` may be `warn` (red) or any class you add in the game's CSS. Pass `null` as
the text to empty a slot.

### `Overlay` — the full-frame glow

```js
Overlay.vignette("#ff2d55", 0.9, 600);   // edge glow (ms = auto-off)
Overlay.clear();                         // wipe everything
```

It carries no word. It is the free-colour glow — the colour of the item just
picked up, of the lane, of the tier — and it is drawn by `ScreenFx.glow`
(below): same arguments, same .5 s ease, `ms` still turning it off, but as
gradient strips under the HUD instead of a blurred box-shadow over it. A
state or an event the house has a name for (a hit, a freeze, a bonus) is a
`ScreenFx` preset, not a vignette. `Overlay.toast`, `Overlay.banner` and
`Overlay.reward` were the motor's first three notification voices; no game
called them once `Pop` took the loud words, and they were deleted with their
CSS and their three nodes when `Notify` (below) took the informative ones.

### `ScreenFx` — full-screen effects, by name

```js
ScreenFx.play("hit");                       // one-shot: in, hold, out
ScreenFx.play("bonus", { color: "#7cf" });  // any field of the preset, overridden
ScreenFx.hold("ice");                       // on while a state lasts…
ScreenFx.release("ice");                    // …and off when it ends
ScreenFx.active("ice");                     // is it up?
ScreenFx.clear();                           // everything off (the motor does it when a round is left)
ScreenFx.define("rage", { color: "#f30", edge: 0.4, pulse: "flicker" });
```

What a game used to paint over its whole screen by hand — a tinted `fillRect`
for a freeze, a red edge on a hit, a painted ice frame — is one call here, so
the colours, the timings and the cost are the house's. **A preset is named
after what HAPPENED, never after what it looks like**: `hit`, `danger`,
`bonus`, `heal`, `shield`, `power`, `ice`, `fire`, `poison`, `water`, `mud`,
`wind`, `knight-blue`, `knight-red`, `sunburst`, `speed`, `dark`. A
game retunes one for itself with `CONFIG.screenFx = { hit: { color: "…" } }`.

An effect is a stack of optional layers under one colour pair (`color`,
`color2`), one pulse (`beat`, `breathe`, `flicker`, `blink`, `flash`, every
`period` seconds — `count: N` plays N turns, and a one-shot then lasts exactly
that: `danger` is two flashes), one entrance (`fade`, `close`, `slam`) and one
blend: a flat `tint`, an `edge` coming in from the glass (`shape: "rim"`, four
bands of one thickness, or `"round"`, a vignette), a crisp `line` on the
glass, a `glow` from a point, a painted `frame`, a sunburst (`rays`, `spin`),
speed `lines` and cinema `bars`. `at: { x, y }` (design px) is where the
glow, the rays and the lines come from. `in` / `hold` / `out` are seconds, in
real time — a slow motion does not stretch them.

**Which layer for which beat.** `Fx.flash` is the impact itself, a white or
coloured fill of the canvas for a fraction of a second; `Overlay.vignette` is
a glow in a colour the game picks per event; `ScreenFx` is everything with a
name — a state held (`ice`, `shield`, `speed`, `dark`) or an event the house
draws the same in every game (`hit`, `danger`, `bonus`, `sunburst`). A game
never paints a full-screen tint, edge or frame on its canvas: holepocalypse's
and parrynormal's freezes and parrynormal's hurt edge were, and are presets
now.

**A painted frame is adopted, never shipped by default.** The shared frames
(`assets/image/master/game-frame-<theme>.png`) are ~140 KB each, so a preset
wears one only when the game names it in `art.objects`
(`"frame-ice": "game-frame-ice"` → `CONFIG.art.frameIce`); without it the
preset draws its edge, at least 0.3 in, in the same colour — `hold("ice")`
reads as frozen in every game. A frame is web-only art in a game that lists
it so (holepocalypse's playable strips it, and gets the edge).

**It may only animate opacity and transform, and it rasterizes almost
nothing.** It stands over a live canvas, so every node is promoted up front
(`will-change`), the pulse is an opacity, the entrance a scale, the sunburst a
rotation and the speed lines a stepped transform. A rim is four nodes each ONE
PIXEL long, stretched along its side by a transform: a gradient is rasterized
over the box it is painted in, so four frame-sized gradients cost seventy
times the old blurred vignette, and the strips cost less than it. The
sunburst and the lines are a square just large enough to reach the farthest
corner. The layer is `#sfx-layer`, a child of `#frame` at z-index 14 — under
the HUD (15), so a frame never covers the score — made on first use;
`?perf=1&off=sfx` takes it out on a device.

**Measured and tested.** `node tools/lab/bench-screenfx.mjs [slug] [--gpu]`
puts every preset and the glow beside what they replaced (the blurred
vignette, a tint and a frame drawn on the canvas every frame): software
raster per firing, or frame intervals in a real window. On vipera the glow
costs 0.00 ms where the old vignette cost 0.05 (one colour), 0.13 where it
cost 0.44 (four colours); every row holds 120 fps on the GPU. `make test`
runs `tools/test/screenfx.mjs`: the contract (the layer's place and z-order,
play / hold / release, the frame and its fallback, danger's two flashes, the
vignette's contract, a round ending clears everything) and every game played
four seconds under every effect without an exception. A change to the
module, or a game moved onto it, passes both.

The module is two files, `packages/shell/screenfx.{js,css}`, joined to the
shell and the motor stylesheet by the builder, because `lab/screen-fx.html`
(*Template screen FX* in the back office) loads them as they are: the presets
are tuned on the code that ships, over a capture of a round, and *Copy
settings* is the line to paste into `PRESETS`.

### `Notify` — the one voice for information

```js
Notify.say("Out of reach", { kind: "warn" });
Notify.say("Taken to the prison", { sub: "Captain · A", kind: "info", icon: "lock" });
```

**Two layers write words, and a third place holds the rules.** `Pop` is what
the player just DID — a word as loud as the action it lands on: a score, a
combo, a power fired, a mistake as it happens ("Combo lost", "Miss", "Both
fall"), and the state that action leaves behind ("Shield down", "Wounded").
`Notify` is what HAPPENED to them:

- an EVENT they did not make — a wave or a boss arriving, the lava surging,
  overtime, the speed going up, the camp's day, a favour acting on its own;
- an action REFUSED that they tried anyway — "Out of reach", "Follow suit",
  "Not enough coins", "The deck is full";
- a RECORD beaten — the motor's own (`Record`, below), nothing to write;
- a MECHANIC met for the first time — `Notify.learn` (below), once per player;
- **anything at all said outside a round** — the village, the map, a view, a
  card. `Pop` lives in `#overlay`, under the screens, so it cannot speak there;
  `Notify` is one layer (z 48) over the round, every view, the wallet band and
  a card, so the same call reads everywhere.

And a RULE — how a thing works, a lesson, a hint — is neither: it is a page of
the game's **guide** (`Game.guide`, `packages/webshell/guide.js`; see
[CLAUDE.md](../CLAUDE.md#the-guide)). It is never a line on screen during play
and never a card opened on the way into a round. A refusal said AT the finger
in the world stays `Pop.text` (radiam's "Frozen", "Blocked"): its whole point
is where it is drawn.

```js
Notify.learn("pot");
```

**`Notify.learn(id)` names a mechanic once per player** — the first round it is
met in, and never again (`guide:<slug>` in Store, erased by the OPTIONS row
with the rest of the game's data). `id` is the guide page that explains it, and
**the page is the words**: the notice reads "New: \<the page's title>"
("Nouveau : …", the motor's own string), carries the book in its icon's slot,
and a tap on it — or on its line in the "!" log — opens that page. A game
writes no word and no sub for it, so a discovery exists once, as its page.
`Notify.learn(id, null, { mark })` remembers `mark` instead of the id, for a
rule told again under a new value (slipdeck's pair floor, `floor10`). It
returns whether the mechanic was new. The old `(id, word, { sub })` form is
still read: its words are said only where there is no guide (a playable).

**A discovery is paced, because a first round meets a dozen.** Learning marks
the page NEW at once — a tag on its row in the guide's contents and a count on
the round's book (the foot bar's GUIDE), both gone once the page is read
(`Notify.fresh()`, `Notify.read(id)`, `guideNew:<slug>` in Store) — or all at
once from the contents, which carry a *Mark all as read* button at their foot
while a page is NEW (`Notify.readAll()`, which also drops the discoveries still
waiting to be said). The notice
waits in a queue the ROUND lets out, on its own clock (`Notify.tick`, from the
frame pipeline, so a card, a pause or a hit-stop holds it): nothing in the
first 5 s after the entrance, one at a time 10 s apart, two a round. What is
left is said once as the round ends — the page itself when one is left,
"9 pages to read in the guide" (which opens the contents, guide id `"*"`) when
several are. Outside a round the queue is said at once, summed up the same
way.

**`Record` says a record once a round**, the moment the HUD score passes the
best one ("New record", "Previous: 12 400"). The motor arms it with the game's
best score as a round starts (bootstrap.js, `startGame`) and checks it on every
`HUD.setScore`; the level layer re-arms it with the level's own best, since a
board of thirty levels has thirty records. A best of 0 is no record yet.

| field   | what it is                                                                                                                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `word`  | the line, in normal case. Translated (`Lang.t`, so a key of `web.copy.<lang>.strings`) and shouted through `upper()`                                                                                                  |
| `sub`   | the second line, translated, never shouted                                                                                                                                                                            |
| `kind`  | `info` (accent) · `gain` (gold) · `good` (green) · `warn` (orange) · `loss` (danger) · `rare` (lilac). A colour and a default icon, nothing more                                                                      |
| `icon`  | a shell piece — `coin ticket super xp star sticker trophy`, painted when the build ships `CONFIG.shellArt` — or a pictogram: `info warn lock unlock heart user check x hourglass sparkles eye trash`. `null` for none |
| `key`   | what two notices are compared on (default: word + sub)                                                                                                                                                                |
| `hold`  | ms fully readable, for a long sentence (gearball's hints take 3200); the house value is 2200                                                                                                                          |
| `guide` | the id of a page of the game's guide: the notice's line in the "!" log opens it                                                                                                                                       |
| `keep`  | `true`: unread in the log until it is opened, wherever the player goes; `false`: unread only on the screen it was said on. Default: the rule under *It keeps a log*                                                   |

**One look, and nothing about it is a game's.** It was chosen in
[`lab/notify.html`](../lab/notify.html) — the `D · Chip` preset — and is written
into the motor as constants, because a notice that varied per game would be
thirteen products again:

- a chip of the wallet band's own family, **pinned top-right**: under the band
  on a view (`--wh-band`), under the HUD in a round;
- **newest on top, four at most** — a fifth sends the oldest out early;
- **the same notice again does not stack**: it bumps a `×N` counter on the one
  already there and restarts its clock;
- it slides in from the right edge, shines once, **shakes when it is a `warn`
  or a `loss`**, and a timer line drains under it for 2.2 s;
- it **leaves by flying into the chip it is about** — a coin notice into the
  coins, a ticket into the collection, xp into the level bar — when the web shell
  has registered where those are (`Notify.target(fn)`, meta.js), and by lifting
  away otherwise;
- a tap dismisses it and a press holds it — **except in a round**, where the
  layer is pointer-transparent: a notice must never eat the tap the game was
  waiting for. **A notice that names a guide page** (`guide`, so every
  `Notify.learn`) is the exception: a tap on it opens the guide on that page,
  in a round too, and the card pauses the round. It says so with the guide's
  book IN THE ICON'S SLOT, in place of its own icon (`.nt-ic.go`) — the line
  is one mark, the words and the timer, here and in the "!" log alike — and
  the Help card says it once, beside that book (`__GUIDE__.tip()`, menu.js
  `fillHelp`).

It is not cleared on a change of screen — the notice fired as a round ends is
the one the next screen must still show.

**It keeps a log**: the last ten notices of the session, newest first, already
translated and shouted — `Notify.history()` hands them over as copies
(`{ word, sub, kind, icon, html, count, at, passed }`) and `Notify.onLog(fn)` is told
when the log moves. A repeat of the notice on top of the log bumps its `×N`
there instead of adding a line. The web shell draws it as the band's **"!"
chip**, last in the row and hidden until the first notice: a tap opens a card
listing the ten in the notice's own dress, with how long ago each was said
(`packages/webshell/meta.js`, section 11c). In memory only — it is what was said
this session, and the save knows nothing of it.

**An entry is unread for as long as it is news, and no longer.** The dot on the
"!" (the count on the casual front's gear) used to stay lit on the home for an
"Out of reach" said a round earlier. So every entry has a scope, decided as it
is said:

| scope    | what                                                                                                                | unread until                 |
| -------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `keep`   | a notice naming a guide page (every `Notify.learn`), and what the player was GIVEN outside a round (`gain`, `rare`) | the log is opened            |
| `round`  | anything else said during a round: an event, a refusal, a record                                                    | the round is over or left    |
| `screen` | anything else said outside a round: a refusal on a view, a confirmation                                             | the player leaves the screen |

`keep: true | false` on a call overrides the rule. A passed entry stays in the
log — it can still be read — with `passed: true`, and lights nothing. The motor
passes both bound scopes on every change of state; the view system passes
`screen` before the view on top changes (`Notify.pass("screen")`,
`packages/webshell/view.js`, `leaving`). A card opening or closing is not a
change of screen.

**The one knob** is `CONFIG.notify = { round: "bottom" }`, for a game whose board
fills the top of the frame (`bouncetry`'s bricks, `echomaze`'s maze): the
round's notices dock over the foot of it instead, clear of the CTA bar and the
corner controls. Everything else is the motor's.

`make events` lists every `Notify.say` next to the callouts (word and sub
editable, fired in the game's own build), and `make text` lists their words.

### Canvas resolution — `view.dpr`, and why it is not `devicePixelRatio`

A backing store must hold the pixels the display will actually show, and not
one more. The frame is scaled to fit the screen, so that number is
`view.scale × devicePixelRatio` per design pixel — which is what `view.dpr` is,
clamped to `[1, 2]`.

The motor used to size it `min(devicePixelRatio, 2)`, ignoring the scale, and
the difference is not small. On a 390×844 phone the canvas is displayed 390×693
CSS px, so:

| device                | drawn (before) | displayed | drawn / displayed |
| --------------------- | -------------- | --------- | ----------------- |
| phone, DPR 2          | 3.69 Mpx       | 1.08 Mpx  | **342%**          |
| phone, DPR 3          | 3.69 Mpx       | 2.43 Mpx  | **152%**          |
| desktop window, DPR 1 | 0.92 Mpx       | 0.27 Mpx  | 341% (kept)       |

Every frame, a phone drew between 1.5 and 3.4 times the pixels it could show,
and a desktop at DPR 1 drew 0.92 Mpx against the phone's 3.69 — four times
less. That is the shape of "it is smooth on my desktop and it stutters on my
phone", and it applies to every game at once because it is the canvas itself,
not anything a game does. `view.dpr` now lands on 100% of the displayed pixels
on both phone rows: the same picture, at 1:1, for a third to a quarter of the
fill.

The `[1, 2]` clamp is deliberate on both ends. The floor keeps a low-DPR screen
supersampled (that 341% row is today's behaviour, unchanged, and it is what
gives a DPR-1 display its anti-aliasing); the ceiling keeps a DPR-4 phone from
allocating 4.3 Mpx. Check what a device would get with
`node tools/lab/bench-pop.mjs --dprs=1,2,3`.

**`CONFIG.pixelRatioMax` lowers the ceiling for one game** (1 to 2). Fill is
what a phone's GPU runs out of first, and a frame made of thick strokes over a
soft ground reads the same at 1.5 device px per design px as at 2 — for 44%
fewer pixels. It is read on every fit, so a game may change it and call
`fitCanvas()` to step its own resolution down on a device that cannot hold the
frame rate; `view.dpr` follows, and so does every cache keyed on it.
`games/chainring` is the one user (THE QUALITY GOVERNOR in its `game.js`):
three levels — 1.5, 1.25, 1 — stepped down when a second and a half of frames
averages under ~50 fps, the canvas resized only while the round is held, the
level kept for a day. `?q=0|1|2` pins one, and a load a tool drives (`?first=0`,
`?force=1`) is never governed.

A game that pre-renders into its own canvas must use `view.dpr` too — read it
where the canvas is built, not once at load, so a resize is followed. Nothing
in a game should ever read `window.devicePixelRatio`.

### `?perf=1` — the readout on the device

A phone that stutters cannot be diagnosed on a laptop: the desktop absorbs
costs the phone cannot. Append `?perf=1` to a game's URL — the built file, the
web build, the site's iframe — and a small box reports, once a second, while a
round is running:

```
fps 41   worst 78ms
main 12ms   >32ms 9/s
paint/raster
audio 142ms   tap 31ms
canvas 1080x2399   q2
```

`worst` is the real frame interval, everything included. `main` is how much of
it the main thread owned, taken from the browser's own long-animation-frame
report (Chromium only; Firefox shows `n/a`). **The gap between the two is the
diagnosis**: a long frame with a long `main` is script, style or layout, and a
profiler will find it; a long frame with a short `main` is paint, raster or
compositing — the main thread was idle and the frame still missed, which is
what an animated paint property or an oversized layer does, and what no JS
profiler shows. The box prints that verdict itself.

The last two lines are what a game on the beat is judged on. `audio` is how
late this device plays a sound, as it reports it — `Beat` takes it out of its
clock (below), and a figure that looks wrong for the phone in hand is the first
thing to read when taps feel late. `tap` is how long the last press waited
between the finger and its handler: a frame's worth means the main thread was
busy. `canvas` is the backing store in device pixels, followed by whatever the
game adds through `window.__perfNote` (chainring: its quality level).

Without the flag not a line of it runs, and `Perf.frame()` in the bootstrap is
an empty function.

**`?perf=bench` makes the device measure itself.** One URL, one tap, about a
minute: the motor fires the same callout sixteen times per variant, back to
back in one session, and prints the table on screen.

```
callout: bonus  x16

variant   p95  worst  slow/s
base       28    91     2.4
glow       21    47     0.8
decor      24    68     1.6
```

Same hardware, same thermal state, same everything but the layer under test —
so the **order of the rows** is the finding. Read that, not the milliseconds.

**Why the sweep runs there and not on a laptop.** It was tried both ways and
they disagreed. A software rasterizer put a callout's halftone decor at 92% of
its cost and the blurred text shadows at nothing; the phone said the opposite,
because a GPU fills area almost for free and pays for blur passes and draw
calls instead. Reading the desktop GPU's own work does not rescue it: GPU work
is asynchronous, the process's task totals double-count nested tasks, and
Chrome exposes no per-layer GPU timing. `node tools/lab/bench-raster.mjs` is
still useful for area-bound work and as a regression guard — a change that
makes a 120 fps desktop drop a frame is catastrophic on a device — but the
number that transfers is measured on the device.

**`&off=…` bisects it on the same device.** The verdict says which half of the
pipeline is at fault, never which layer, so switch one suspect off and play the
same beat again:

| `off=`  | what it takes out                                            |
| ------- | ------------------------------------------------------------ |
| `vig`   | `Overlay.vignette` — the glow (ScreenFx.glow)                |
| `sfx`   | `ScreenFx`, the full-screen effects layer, outright          |
| `decor` | the layers behind a callout's word (band, dots, rays, ring…) |
| `word`  | the word's own glyph layers (stroke, extrusion, glow)        |
| `pops`  | every callout, outright                                      |
| `fx`    | the canvas juice: bursts, rings, the full-frame flash, shake |

Several at once, comma separated: `?perf=1&off=vig,decor`. Canvas drawing is
rasterized off the main thread too, so `off=fx` against `off=pops` is what
separates the two halves of a pickup — the canvas or the DOM. The box lists
what is currently off, so a reading can never be misattributed.

### `Pop` — comic callouts

**Every MOMENT a game writes goes through `Pop`** — the beats that celebrate a
player action (score gains, combo milestones, tier-ups, hero beats) and the
mistakes as they happen, which the `alert` style carries. A status line — a
state, a refusal, a lesson — is not a moment and goes to `Notify` (above). A look is designed in the motor itself (the POP LAYER block of
`packages/shell/motor.css`, the `STYLES` table of `packages/shell/shell.js`) and
previewed in [`lab/overlay-pop.html`](../lab/overlay-pop.html) — every style of
that table and `Pop.text`, fired in a game's own web build (`make events` →
`/pop`); what a given game already
fires, in that game's own build, is `make events`. The WORDS themselves — every
one of them, next to the manifest's FR and EN copy and the rest of what the game
says — are `make text`, the copy desk.

| call       | what it is                             | where it is drawn     | when to use it                                       |
| ---------- | -------------------------------------- | --------------------- | ---------------------------------------------------- |
| `Pop.show` | a comic callout: word, sub-line, decor | DOM, capped at 4 live | a MOMENT — a milestone, a tier-up, a hero beat       |
| `Pop.text` | a number floating up from a point      | canvas, uncapped      | a VALUE — the `+40` over the thing that was just hit |

`Pop.text` was `Fx.text` until the two were merged: a game had two notification
systems, and the split was a rendering detail, not a design one. The costs are
what keep them apart — a callout is rasterized and capped, a number is one
`fillText` and fires several times a second — so a beat that scores takes
`Pop.text`, and the milestone it crosses takes `Pop.show`.

```js
Pop.text(x, y, "+120", { color, size, tier:0..3, life, vy });
```

`tier` escalates the text treatment (outline → glow → gradient) — 0 for a plain
`+10`, 3 for a screen-shaking milestone. Both halves go dark together: the
web target's OPTIONS switch and `?perf=1&off=pops` take out the pair, and
`Pop.text` only shows while a round is running, because the frame pipeline is
what draws it.

```js
Pop.show("score", { word:"+250", at:{ x:ball.x, y:ball.y - 50 } });   // impact point
Pop.show("combo", { word:"Combo x5", sub:"+120" });                   // milestone → COMBO x5
Pop.show("ultra", { word:"Chain x20", sub:"+400" });                  // hero beat
var h = Pop.show("danger", { word:"Sudden death", hold:-1 });         // stays…
h.close();                                                            // …until closed
Pop.clear();                                                          // wipe (Overlay.clear does it too)
Pop.setEnabled(false);                                                // the web target's OPTIONS switch
```

Styles, from quiet to loud:

| style      | what it is                                         | default anchor |
| ---------- | -------------------------------------------------- | -------------- |
| `score`    | the small `+250` rising off the impact point       | caller-set     |
| `alert`    | a mistake: chain lost, wall hit. Compact, no decor | `hudUnder`     |
| `streak`   | chain staying alive, chevrons pushing sideways     | `left`         |
| `bonus`    | reward sticker on halftone dots                    | `lower`        |
| `ribbon`   | comic banner sweeping across                       | `upper`        |
| `combo`    | milestone chip on a shockwave                      | `upperRight`   |
| `perfect`  | gold + sparkles + rays, the "you nailed it" beat   | `upper`        |
| `manifest` | poster announcement (level up, unlock)             | `center`       |
| `danger`   | hazard tape, blinking for the whole hold           | `top`          |
| `record`   | end-of-run peak: band, rays, sparkles, confetti    | `center`       |
| `ultra`    | the hero moment: rays, chroma, maximum size        | `center`       |
| `vert`     | vertical manga column hugging one edge             | `edgeRight`    |

Per-call options: `word`, `sub`, `at` (anchor name or `{x,y}` in design px),
`rot`, `cls` (an extra class, to retint one call from the SKIN block), `hold`
(ms fully readable, `-1` = until `close()`), `enter` / `exit` (ms), `silent`
(build the callout without its full-frame impact — no shake, flash, edge glow or
confetti; used by the intro prewarm pass).

Anchors are fractions of `Layout`, so a callout is always clear of the HUD, the
CTA bar and the device insets: a 3×5 grid (`topLeft` … `bottomRight`) plus
`hudUnder`, `ctaAbove`, `edgeLeft`, `edgeRight`. An anchor is the **centre** of
the callout, so the top row already leaves room for a word plus its sub-line. An
over-long word is scaled down and pulled back inside the frame automatically, and
so are the two things that can be wider than it — the plate a style may put
around the word (`combo`) and the shockwave ring behind it — because `#ov-pops`
clips and an off-centre anchor would otherwise slice them off. The soft decors
(band, dots, rays, chevrons, stripes) are drawn wider than the frame on purpose
and keep bleeding off both edges.

Retheme a style from the game's SKIN block by overriding its tokens — never edit
the machinery:

```css
.pop-combo { --chip:#12042e; --chip-line:#c9b4ff;
  --fill:linear-gradient(180deg,#ffffff,#7c5cff); }
```

**No callout's word is blurred any more, and `--glow` is read by `record`
alone.** The default glyph stack was three solid extrusion copies, a blurred
ground shadow and a blurred coloured glow; bisected on a phone with
`?perf=1&off=…`, those two blurs were the single biggest cost in the whole
callout layer — the worst frame of a pickup went from 90 ms to 50 ms with them
off, while removing the 14px stroke changed nothing at all and the gradient
face bought 10 ms. Every shadow layer follows the painted shape, so each blur
convolves the whole stroked glyph run, at ~1.6× device scale, on a layer
created on that very frame. The stack is now solid-only; `record`, which fires
once at the end of a run, keeps the full treatment and is the only place a
SKIN's `--glow` still shows. Set it anyway — it costs nothing and it is what
the end-of-run peak reads. And a single-span word no longer runs the per-glyph
`pop-ltr` animation, which multiplied that layer's raster scale by 1.6 on top
of the entry's own peak; the staggered styles (`letters`, `vertical`) still do.

`combo` is the one callout a good run fires over and over, so it is built as the
cheapest thing in the catalogue: a chip that hugs its own word (the plate is a
`background` on `.pop-body`, not a decor node), a hollow ellipse for the
shockwave and four solid bars for the corner ticks — no `clip-path`, no mask, no
`filter`, no full-frame layer. Its entry (`chip`) never scales past 1.06, so the
compositor rasterizes it at the callout's own size. Retint it, leave the geometry
alone.

A style's full-frame impact (`shake`, `flash`, `vignette`, `confetti`) is
delegated to `Fx` and `Overlay`, so there is never a second shake system. Sound
stays with the caller: play your own sample on the same beat.

**A decor may animate `transform` and `opacity`, and nothing else.** The three
scrolling decors (the ribbon's speed lines, the hazard tape, the chevrons) used
to slide their gradient with `background-position`, which is a paint property:
the browser repainted the whole masked layer on every frame the callout was up.
On a phone that is the stall; a desktop absorbs it, which is why it went
unnoticed. Measured with `node tools/lab/bench-pop.mjs` on an emulated phone at
DPR 3, raster time over a 3 s window:

| callout  | before  | after |
| -------- | ------- | ----- |
| `ribbon` | 2575 ms | 85 ms |
| `danger` | 818 ms  | 34 ms |
| `streak` | 390 ms  | 43 ms |

The gradient now rides a `::before` one tile wider than its box and slides with
`transform`, which the compositor plays without a repaint — same picture, same
motion. `background-position`, `box-shadow`, `filter`, `left` / `top` and
`width` / `height` are all paint or layout properties: none of them belongs in
an animation that runs while a game does. Run the bench before adding a decor
that moves.

#### The overlay must never cost the gameplay a frame

A callout lands on the exact frame the player earned something — the worst
possible frame to drop. These rules are what keep it free, and they were all
measured (frame times recorded in a running round, not guessed):

- **`Pop.prewarm()` runs on the intro.** A style's first rasterization costs
  50–80 ms (gradient text clipped to glyphs, clip-paths, masks). The motor builds
  every style once, hidden, one per animation frame, while the intro is up. Do
  not remove the call in `init()`, and do not "optimize" it to
  `visibility:hidden` — an invisible layer is never rasterized, so it warms
  nothing.
- **The word is one layer.** Per-glyph nodes only exist for `letters` (staggered
  drop-in) and `vertical` styles; every other style paints the whole word as a
  single layer. Splitting a word into 9 gradient-clipped glyph layers costs ~8×
  the raster.
- **`will-change` on `.pop-word` / `.pop-anim` / `.pop-out`.** Without it the
  text is re-rasterized the instant the entry animation ends — a 40–50 ms frame,
  every single callout.
- **No CSS `filter` on a callout layer, ever.** A filter puts the node on its own
  offscreen render surface, which the compositor rasterizes at the *largest*
  scale of the entry animation — `slam` starts at `scale(3.1)`, so a 20 px glow
  costs ~9× the pixels of the word, in one blocking pass, on the exact frame the
  player earned. Measured (390×844 @3, software raster, CPU ×4): a `combo`
  callout stalled the frame train **50 ms** with `filter: drop-shadow`, **9 ms**
  with the same glow expressed as a `text-shadow` on `.pop-ltr`. A blurred
  text-shadow is cheap where a filter is not — Skia blurs the glyph mask into
  tiles the page already rasterizes, spread over the raster threads.
- **No full-screen decor layers.** Flashes go through `Fx.flash` (drawn on the
  canvas we already paint). The ray disc is sized to its **mask**, not to the
  frame: everything past 62 % of the radius is transparent, so the box is 560 px
  with the mask stops rescaled by the same factor — identical circle, 23 % less
  stalled frame time than the 760 px version. It is also **static**: rotating a
  masked conic gradient repaints it every frame and costs ~40 % of the frame
  budget for as long as the callout is up.
- **`flash` is for rare beats.** A full-screen white veil on a callout the player
  earns every few seconds reads as the game hitching, not as a reward. `combo`
  therefore carries none; `ultra` keeps its own.
- **A frequent callout is sized to its own text and entered from close by.** The
  compositor rasterizes an animated layer at the *largest* scale of its
  animation, so an entry that starts at `scale(3.1)` (`slam`) pays for ~9× the
  pixels it ever shows. `combo` used to slam a 600×430 jagged star built from two
  32-point `clip-path`s and hitch for a second doing it; the `chip` entry stays
  inside 0.86–1.06 and its decor is solid colour on rounded boxes animated with
  `transform` and `opacity` only, which the compositor plays without
  re-rasterizing anything.
- **Timings are short on purpose** (0.9–1.4 s end to end). Lengthen `hold` per
  call when a beat needs it; never raise the defaults.
- **At most 4 callouts live at once.** Over the cap the oldest is dropped. A
  player mashing the screen would otherwise stack a dozen layers — measured at
  18 taps/s that was 134 dropped frames in 9 s, and 0 with the cap. Games never
  have to rate-limit their own feedback.

If you add a style, measure it — and measure the **frame gap** it causes, not the
total raster it does. The two disagree: a `filter` does *less* total raster work
than the text-shadow that replaces it, but does it in one blocking pass, which is
what the player feels. On the reference profile above, every style except `ultra`
(its ray disc) and `manifest` (per-glyph nodes) now costs **zero** dropped
frames.

### `Fx` — canvas juice

```js
Fx.burst(x, y, { color, count, speed, size, life, grav, angle, spread });
Fx.ring(x, y, { from, to, color, width, life });
Fx.shake(magnitude, seconds);
Fx.flash(color, alpha, decay);
Fx.freeze(seconds);     // hit-stop: the world pauses, the effects do not
Fx.reset();             // called for you by startGame()
```

`color` may be an array: each particle picks one. There is no `Fx.text` — the
floating number is `Pop.text` (above), so every word a game writes belongs to
one module.

### `Enter` — the round's entrance

A round does not cut into a world already standing: it **assembles**. The
ground is on screen from the first frame and **stands alone for a full
second** (1.25 s from `startGame`, the intro screen's fade included), then
every element of the world arrives one after the other — drawn big and
transparent, as if it fell from the glass, and shrinking onto its own place
with a small overshoot — and the HUD's three slots drop in last. 1.8 to 3.6 s
in all; a tap skips it.

The motor cannot tell a brick from a backdrop, so the game names its elements
in `render()`:

```js
if (Enter.begin(x, y)) {      // (x, y): the point it lands on, its centre
  drawBrick(b);
  Enter.end();
}
```

- **The order of the `begin` calls is the order of arrival** — whatever
  `render()` opens first lands first. The slots are spread over the element
  COUNT: six arrive a beat apart, sixty cascade in over the same ~1.3 s.
- **Anything drawn outside a `begin` / `end` is ground**, visible from frame one.
- A `begin` that returns **false** is an element that has not arrived: skip it
  and do not call `end()`. Every `true` is matched by exactly one `end()`.
- Outside the entrance `begin` returns true and costs nothing: the calls stay.
- Elements nest (a board, then its pieces): a child composes with its parent
  and takes a later slot.
- `Enter.begin(x, y, { last: true })` takes no slot: the element lands **after
  all the others, in one piece**, and closes the entrance. It is for the one
  thing the round is about and that must be read whole — echomaze's labyrinth,
  which is on screen to be memorised, and whose reveal clock only starts once
  it has landed, since the entrance holds the world.
- `Enter.begin(x, y, { rank: n })` moves an element in the ORDER without
  moving it in the PAINT: the slots go to the elements sorted by rank (0 by
  default), in open order inside one rank. It is how a game lands what it
  paints on top before what lies under it — gearball lands its gears (0),
  then its track (1), then the return behind both (2). A nested child keeps
  its own rank.
- The scale is a transform, so a `ctx.setTransform` inside an element escapes
  it. The fade rides on `ctx.globalAlpha`, which the motor shadows for the
  length of the entrance so a game writing `globalAlpha = 1` inside an element
  stays faded; the shadow is deleted on landing.

While it plays the round is **held**: no `Game.update`, no round clock, no
`Beat`, no input to the game (the press that skips it is eaten, its move and
up with it). `Pop.show` and `Notify.say` fired meanwhile — a "Get ready" from
`reset()` — wait for the landing (`Enter.later(fn)`). The round's music starts
on landing too, so a game on the beat starts on beat 0 with its bed; on the web
the menu's bed plays on under the entrance and crossfades there. A game whose
`reset()` picks its own section with `Music.play` has started it already.

`CONFIG.enter = false` opts a game out. The HUD's drop is the
`#frame.enter-wait` / `#frame.enter-go` pair in `packages/shell/motor.css`.

### `Round`

```js
Round.left()      // seconds remaining
Round.elapsed()   // seconds played — handy for difficulty ramps
Round.stop()
```

### Engine basics

```js
view, Layout, ctx, canvas          // see above
Input.on("down"|"move"|"up", fn)   // design-space pointer events; ONE finger
                                   //   (the first on the glass) unless
                                   //   CONFIG.multiTouch = true: then every
                                   //   finger, each event carrying p.id (its
                                   //   touch identifier, "mouse" for a mouse),
                                   //   so a thumb on a dial and a finger on a
                                   //   button are two gestures (parrynormal)
Input.at(type, x, y)               // synthesize one (used by the SPACE key)
Input.swipe(dir, dist)             // synthesize a whole flick (the arrow keys)
Loop.start(u, r) / stop() / pause() / resume()
Loop.rate(k)                       // time scale on the simulation: the frame still
                                   //   renders at 60, update() is handed k * dt, so
                                   //   world, round clock and game slow together.
                                   //   start() resets it to 1.
Sound.unlock()                             // must run in a user gesture (iOS)
Sound.clip(name, vol, rate)                // embedded ASSETS.sounds — the default
Sound.beep(freq, dur, type, vol)           // synth fallback, for an event with no clip
Sound.arp([freqs], stepMs, dur, type, vol) // rising celebration run
Sound.cue(name, vol, rate, freq, dur, type) // clip if embedded, else a beep
Sound.setMuted(bool) / isMuted()           // the web target's OPTIONS switch
Music.start() / stop(fade)                 // background bed (see below)
Music.play({from,length,rate,gain})        // loop one section of the track
Music.arm(section)                         // ...from the next start(), silently
Music.duck(factor, secs) / unduck(secs)    // dip under a foreground moment
Music.setMuted(bool) / isMuted()           // stops a bed already playing
Beat.beats() / next(div) / pulse(div)      // the musical clock (see below)
Beat.period() / seconds(beats) / locked()
Store.get(key, def) / Store.set(key, value)          // localStorage + memory fallback
Lang.t(str) / Lang.code()                  // the FR/EN dictionary (see below)
upper(str)                                 // capitals, accents off (see below)
Rand.range(a,b) / int(a,b) / pick(arr) / chance(p)
preloadImages(done) → Images[key]          // decoded embedded images
                    → ArtImages[key]       // …and the painted artwork (see below)
Icon.draw(ctx, key, cx, cy, size, colour)  // an embedded SVG icon, tinted
Icon.get(key, size, colour) → canvas       // …or the tinted canvas itself
Confetti.burst(n) / clear()
rgba("#rrggbb", alpha) → "rgba(…)"
clamp(v, lo, hi)
freeCanvas(cv) → null                      // give a replaced cached canvas's pixels back now
```

**A cached canvas is built once per thing it depends on, never per round, and
the one it replaces is freed.** A backdrop, a strip or a sprite set baked from
`reset()` is rebuilt on every replay, and what it replaces is garbage whose
backing store — and on a phone the GPU texture behind it — lives until a major
GC: that GC lands mid-round, a few rounds later, as the hitch the first round
never has. So key each cache on a signature of exactly what it is made of (the
viewport, `view.dpr`, the level's band, whether its art has decoded) and
rebuild only when that changes, the way `games/vipera` keys its scenery on
`jungleSig`; and pass the canvas being replaced to `freeCanvas`, which zeroes
its size so the pixels go at once (`bg = freeCanvas(bg);`). Never on a canvas
still being drawn.

Every sound effect is a clip picked from the shared **`assets/audio/sfx/`** library and
embedded in `ASSETS.sounds` — see [ASSETS.md](ASSETS.md#sound-effects-always-come-from-assetsaudiosfx).
One sample per event, pitched with `rate` instead of duplicated.

Pictograms work the same way: pick one from the shared **`assets/motor/lucide/`** pack,
encode it with `node tools/lab/embed-icon.mjs <name> --key icoThing`, paste it into
`ASSETS.images`, and draw it with `Icon.draw`. Icons are authored white — an
`<img>` has no `currentColor` to resolve — so `Icon` tints them through a
`source-in` fill and caches one canvas per key+size+colour. Never `drawImage`
the raw SVG. See [assets/motor/lucide/README.md](../assets/motor/lucide/README.md).

### `Lang` — the game, in the player's language

A game is **written in English** and **translated in its manifest**, by a
dictionary whose key is the English string itself:

```json
"web": { "copy": { "fr": { "strings": {
  "Last life":  "Dernière vie",
  "Chain x":    "Chaîne x",
  "Torn apart": "Déchiqueté"
} } } }
```

There is no key to invent, no second file, and a string with no entry falls back
to the English rather than to an empty box. The builder injects the block as
`CONFIG.web`, the web shell hands the right language to `Lang.set` at boot and
again whenever OPTIONS switches it, and the playable — which has no `CONFIG.web`
at all — keeps `Lang.t` as the identity and ships in one language, as an ad
creative always has.

**The motor translates where it WRITES a word**, so a game needs no change for
the whole of what it says to switch language:

| written by                                                   | translated                          |
| ------------------------------------------------------------ | ----------------------------------- |
| `CONFIG.copy.*`                                              | on boot and on every switch         |
| `Pop.show` — `word` and `sub`                                | at the call                         |
| `Pop.text` — the string                                      | at the call                         |
| `HUD.setLeft` / `setRight` — both slots                      | at the call, and re-run on a switch |
| `endRound` — `title`, every row's `label` and string `value` | on the end screen                   |

**The one thing a game does itself is the string it BUILDS.** `"x" + mult + " STREAK"`
reaches the motor already assembled and no dictionary keyed on the finished
sentence can match it, so the game wraps its own literal:

```js
Pop.show("streak", { word: "x" + mult + Lang.t(" streak") });   // " streak" → " d'affilée"
ctx.fillText(upper(Lang.t("Exit")), mid, top - 1);              // ...and anything the game paints itself
```

`Lang.t` is evaluated at the call site, every round, which is what makes the
switch live. Two rules follow: **never wrap a comparison or a key**
(`reason === "jam"`, `Store.get("bestScore")` are code, not copy), and **keep
the pieces translatable on their own** — an English plural built as
`n + " pulse" + (n > 1 ? "s" : "") + " spared"` only survives if the French
pieces take that same s (" impulsion" + "s" + " d'avance").

`make text` is the gate: it reads all four sources back, lists the dictionary
under *Game words*, and prints **`N untranslated`** — every string the game
writes that has no FR entry. A game is done when it prints *fully translated*.

### `upper` — capitals are a look, not a spelling

**Every string in the repo is written in normal case** — a lowercase sentence
with a capital on its first letter and on a proper noun. `"Best score"`,
`"Time's up!"`, `"Chain x"`, `"Dernière vie"`. That is what a game's four
sources hold, what `make text` proofreads and what a dictionary is keyed on.

The screens that shout are the ones that ask for it, through `upper`:

```js
upper("Best score")    // "BEST SCORE"
upper("Déjà vu")       // "DEJA VU"     — a capital carries no accent here
upper("Chain x3")      // "CHAIN x3"    — a unit glued to a number keeps its case
upper("1.2s per hop")  // "1.2s PER HOP"
```

Two rules beyond `toUpperCase`, and both are there because of what the games
actually write.

**Accents come off.** The display faces a playable uses are drawn for capitals
without diacritics, and an É at 96px of Impact collides with the line above it.
So `Ç` is `C`, `Œ` is `OE`, and the French of the thirteen reads CA MELANGE and
MEILLEURE CHAINE. It is the whole reason a game cannot simply write its capitals
by hand: nobody remembers to strip an accent, and `text-transform:uppercase`
cannot.

**A lowercase run touching a digit is a unit or a multiplier, not a word**, and
it is left alone: `x3`, `12.3s`, `1er`. A game assembles those by concatenation,
which is why the rule is applied to the FINISHED string at the sink rather than
left to each call site. Markup is stepped over too, so a `<b class="w-tap">`
cannot be shouted into a different class.

**The motor shouts on its own** wherever it writes a word, right after `Lang.t`:

| shouted                                                                                       | not shouted                                          |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `CONFIG.copy.start` / `ctaBar` / `ctaEnd` / `scoreLabel` / `endScore` / `gameOver` / `timeUp` | `CONFIG.copy.replay` — the replay link is a sentence |
| `CONFIG.title` on the intro                                                                   | `CONFIG.tagline` — one sentence, in colour           |
| `Pop.show` — `word` and `sub`                                                                 | the level objective                                  |
| `Pop.text` — the floating value                                                               | the store listing and its card lines                 |
| `HUD.setLeft` / `setRight` — both slots and both labels                                       |                                                      |
| `endRound` — `title`, every row's `label` and string `value`                                  |                                                      |

**A game calls it itself only for what it paints on the canvas** — `ctx.fillText`
is the game's own draw and the motor never sees the string:

```js
ctx.fillText(upper(Lang.t("Chute")), x, y);
```

The web shell does the same with its own strings: `packages/webshell/*.js` each
carry a `CAPS` list next to their `STRINGS` table naming the keys the screen
shouts, and the table itself is written in normal case like everything else.

### `CONFIG.art` — the painted artwork

A game declares nothing to get its painted screens. `tools/build/build.mjs`
reads `assets/image/embed/<slug>-<role>.webp` — the shipping cut written by
`tools/lab/encode-art.mjs`, out of `assets/image/master/<slug>-<role>.png` for
what the game owns and out of the cut its `art.objects` points at for an object
— and injects what it finds as `CONFIG.art.<camelRole>`. **A file name is the
whole declaration** for the first, a line in the manifest for the second; see
[ASSETS.md](ASSETS.md#painted-artwork-comes-from-assetsimagemaster-re-encoded-into-assetsimageembed).

```js
CONFIG.art = {
  backgroundPhone: "…",   // behind the intro and the end screen
  backgroundDesk:  "…",   // the bands around the frame — WEB TARGET ONLY
  title:           "…",   // the logotype: replaces #app-icon AND #intro-title
  characterSad:    "…",   // the end screen's face, by star count:
  characterNeutral:"…",   //   0 → sad, 1-2 → neutral, 3 → happy
  characterHappy:  "…",   //   stars:null → neutral
  decor01:         "…",   // the decor pool — see `Decor` below
  // …plus anything else named <slug>-<name>.png, e.g. slipdeck's cardKing
};
```

Each value is a data URI in the single-file builds and a hashed file path in the
split site build — the same source, nothing target-aware in the art itself,
because the splitter externalizes data URIs out of the config region.

Everything in `CONFIG.art` is decoded by `preloadImages` before the intro shows
(`ArtImages`), **except the keys `CONFIG.artLazy` matches** — a RegExp a game
sets for art it only ever hands to an `<img>` and in numbers no loading screen
should wait on. `games/stratideck` sets `/^cast/` for its 120 portraits; they
stay in `CONFIG.art` and load when a screen draws one.

**`CONFIG.artLate` is the tier between the two**: a RegExp for art no FIRST
screen shows but that should be warm by the time a screen asks for it. The
loading screen does not wait on those keys; they are fetched the moment it is
done, and reach `ArtImages` then — so a canvas reader must check `.complete`,
and it is meant for what the page hands to an `<img>`. `games/triverse` sets
`/^sticker\d+$/`: its twenty stickers were half of what the web build
preloaded before showing anything.

**Where each piece is consumed.** `packages/shell/shell.js` holds an `Art`
module that inserts `.screen-art` on the intro and the end screen, swaps the
logotype into `#intro-title` and picks the face on `endRound`;
`packages/platform/web.js` hands the desk background to
`packages/frame-web/frame.css` through `--art-bg-desk`.

**One scene per band: `Art.backdrop(key)`.** A game whose look turns over with
the climb ships one painting per band —
`<slug>-background-phone-<name>.webp` → `CONFIG.art.backgroundPhone<Name>` —
and then there is no plain `backgroundPhone` key at all. `Art` resolves the
FIRST variant alphabetically as the game's own scene, which is what the intro,
the web menu and the level map wear (`Art.sceneKey()`), and a game moves the
scene for the band it is playing with `Art.backdrop(key)` — from `reset()`,
next to the `Music.play` that moves the bed with it. The END SCREEN and, for a
`CONFIG.sceneArt` game, the round follow; the three screens above deliberately
do not, because none of them belongs to a level.

`games/echomaze` is the reference: five halls over thirty levels, on
`CONFIG.bands` next to each band's stretch of the track, and the round paints
its own out of `ArtImages[BAND.scene]`. `games/blight` is the second, and it
shows what the set is worth to a game that already had a picture behind its
world: its round was painted over `ASSETS.images.bg`, a 181 KB jpeg that was
this game's own scene re-encoded, so the five bands cost it nothing to embed
and gave 181 KB back — a playable ships the one picture it always did, and only
the web build carries the other four. **A playable ships the first scene
alone** — one round at level 0 can only ever show one, and the other four would
be ~390 KB of base64 it never reaches (`tools/build/build.mjs`, `SCENE_SET`),
which is why the first band takes the first picture alphabetically.

A game that darkens its scene must darken each one *separately*: five paintings
are rarely equally bright, and echomaze — played in the dark, where the art may
only ever be a texture its echo arcs read against — carries a measured `scrim`
per band, each solved for the same residual luma, so the colour carries the
variety and not the light.

**The character stands behind the column.** Centred on the bottom edge,
cropped by it (44px of bleed — the feet, where the top edge would take the
head), a little bigger than its 594x660 box and at a third of its strength: it
is the screen's backdrop, and it rises alone as the first beat of the reveal.
It replaced a corner figure that arrived at twice its size and shrank one step
per beat (chosen in `lab/end-screen.html`).

It may overlap because it **cannot hide anything**: `#eo-char` is painted before
everything the reveal writes, at one shared z-index, so the title, the score,
the rows and both buttons land on top of it — the worst case is a face partly
covered, for a beat.

**Four stat rows, at most** — for the column's own sake, not the character's.
Ten rows overflow the frame (the title starts at y=-70) and the cascade drags.
What the row count no longer decides is whether there is a face at all: the fit
that used to be measured band by band against the finished column was worth
120-165px on most of the thirteen and nothing on the dense ones, which is why it
went away.

**Behind the round: `CONFIG.sceneArt`.** Off by default, because most gameplays
are balanced against the flat ground their SKIN paints and a picture under the
world costs contrast. A game that reads fine over its scene opts in, and then
**must not paint an opaque ground of its own** — ask `Art.scene()` in
`render()`:

```js
if (!Art.scene()) { /* the gradient / felt / cavern the game painted before */ }
```

Do not clear the canvas yourself: the frame pipeline does it, and it has to,
because `frameRender()` calls `Game.render()` *inside* `Fx.begin()`'s shake
transform — a full-canvas `clearRect` there covers a shifted rectangle and
smears a few pixels of the previous frame along two edges for as long as the
shake lasts.

`games/slipdeck`, `games/marshmelt` and `games/radiam` are the three that opt
in — and `radiam` is the one whose picture changes per band,
so `Art.backdrop` moves the round's scene along with the end screen's.
(`games/chainring` was a fourth until its biomes needed a ground they could
guarantee the contrast of: it paints a kaleidoscope per biome instead, one
rotated blit of a disc built once — see its `drawGround`.)
The picture is a CSS layer under the canvas (`.frame-art`), not a per-frame
`drawImage`: a full-screen blit of a backdrop that never changes is ~2.7 Mpixel
a frame on a 3× phone, and a layer costs the compositor nothing. The one
consequence is that it does **not** ride `Fx.shake`, which transforms the canvas
context — a still backdrop under a shaking world is how this normally looks, and
`Fx.flash` still covers it, being painted on the canvas above.

Contrast is the whole risk, so the scrim over the picture is the token
`--scene-scrim` (default `rgba(4,5,14,.34)`): a SKIN that needs the scene pushed
further back raises it and changes nothing else.

Because `Art.scene()` is false without artwork on disk, the `else` branch is
also the free fallback — the game paints exactly as it always did.

**To draw a piece on the canvas**, read `ArtImages[key]` — the `Image` the
preloader decoded, guarded with `img.complete && img.naturalWidth` so a
cache miss falls back to whatever the game drew before:

```js
var art = ArtImages.cardKing;
if (art && art.complete && art.naturalWidth) ctx.drawImage(art, x, y, w, h);
```

`ArtImages` is deliberately separate from `Images`: those keys belong to the
game, and a picture called `title` must never collide with a sprite called
`title`. `games/slipdeck` is the reference — it paints the jack, queen and king
illustrations into its court cards.

Every piece is decoded during the loading screen, which is the only moment where
waiting for it is free: the logotype *is* the intro's headline, and a 35 KB WebP
that decodes after the screen is up shows as a blank where the title goes.

A game with no artwork degrades on its own and needs no branch: the app icon
comes back, the CSS title comes back, the end screen keeps its flat tint, and
the web menu falls back to `ASSETS.images.bg` and then to the SKIN's gradient.

### `CONFIG.brand` — the studio signature

The newrare mark, the studio's name and the build's version number, in the
**bottom-left corner of the title screen**. A game declares nothing and calls
nothing: `tools/build/build.mjs` injects

```js
CONFIG.brand = { label: "Newrare", version: "1.0.0", mark: "data:image/webp;base64,…" };
```

into every target, and `buildBrand()` (`packages/shell/shell.js`) builds the
block on the intro. The mark is `assets/image/brand/newrare.webp`, the shipping cut of
the site's own logo written by `tools/lab/encode-art.mjs`; the number is
`version` in the game's `manifest.json`, falling back to `android.versionName`
so a game on Play has one place to bump. With neither, the line collapses and
the signature keeps the mark and the name.

It sits on the web menu's own margins — 44px in, 72px up from the safe area —
so on the web target the signature and the menu take one bottom corner each,
and a playable's corner is identical to its web build's. It is
`pointer-events:none` at `z-index:4`, over the decor layer and under nothing
the player touches.

**On the web target it is the BARE title screen's and nothing else's.** A
panel's card lands exactly where it sits, and a version number under OPTIONS or
HELP reads as part of the panel, so `packages/webshell/menu.css` fades it out
under `#screen-intro.web-open` — the class the panels already raise. The map,
the album and the shop are layers of their own above this screen and cover it
without a rule.

### `Cross` — the way out of a card, on its top-right corner

The top-right corner of a card is where a thumb looks for the way out, so that
is what stands there and nothing else does (`packages/shell/motor.css`, CARD,
`.mt-x`). The web shell's modal builds the cross itself for every card that
can simply be put away; a game whose own sheet is a card over its round asks
the motor for the same one, and writes no "tap to close" line.

```js
Cross.add(card, function () { closeTip(); });   // on a `.mt-card`: astride its top-right corner
Cross.corner(layer, function () { closeTip(); });   // a card with no plate: the frame's own corner
```

Both return the button. With a function, the press never reaches what is under
the card; without one the cross is drawn and not wired, for a layer that takes
no pointer and lets the canvas read the tap (`games/stratideck`'s sheets,
`games/pawko`'s big card). A card that wears the cross is put away by it and by
the veil around the card, not by a tap on the card itself. A card whose tap is
a CHOICE (`games/gearball`'s deal, `games/slipdeck`'s pick) keeps its tap line
and wears no cross. A count that used to sit on that corner (`.mt-pin`) is on
the top-left one.

### `Decor` — the game's own objects, on the screens

`assets/image/embed/<slug>-decor-NN.webp` is the **decor pool**: four or five small
painted objects — a gear, a leaf, a card fan — cut out of the game's own object
sheet with `tools/lab/cut-objects.mjs … --adopt 1,4 --as decor`. A game names
none of them and wires nothing: the pool is every `CONFIG.art` key that starts
with `decor`, and `Decor` (in `packages/shell/shell.js`) scatters it over the
screens.

Where it lands, and who asks for it:

| screen                           | who calls it                    | pieces |
| -------------------------------- | ------------------------------- | ------ |
| the end screen                   | the motor, on `setState("end")` | 2      |
| the web menu's panels            | `packages/webshell/menu.js`     | 2      |
| the pause card                   | `packages/webshell/menu.js`     | 1      |
| the level map, and its help card | `packages/webshell/levels.js`   | 2 / 1  |

```js
Decor.dress(node, {
  count: 2,                       // 1..3, clamped — never a collage
  spots: ["tl", "tr", "l", "bl"], // which anchors this screen allows
  size: 195,                      // base width in design px, varied per piece
  opacity: 0.5,                   // what a piece BEHIND the content is worth
  front: 0.35                     // the odds one lands in front of it instead
});
Decor.clear(node);                // when the screen goes away
```

The rules the layer obeys, and each of them is a limit: **three pieces at most**
(past that the screen is wallpaper), **every piece bleeds off an edge** (one
floating clear of a corner is a sticker — the same reason the end screen's
character is cropped), **nothing is drawn per frame** (two DOM nodes and a
composited bob; a still object blitted on the canvas would bill a game's frame
budget for something that never changes) and **no piece takes a tap**.

Pieces come out of a bag reshuffled only once it is empty, so a pool of four
dresses four screens running without repeating itself, and each takes its own
size, tilt, flip, bob and depth. **The round is never dressed**: it used to get
one or two pieces in its corners at 0.2 opacity, and a bobbing, drop-shadowed
picture over a live world was a layer re-rastered over the canvas every frame,
on every game, for something nobody looked at — it was taken out for the frame
rate.

`CONFIG.decor = false` turns the whole layer off. A game with no
`decor-NN` art has an empty pool and never sees any of it.

### `Music` — the background bed

A game gets looping music by embedding **one** clip under the reserved key
`music` and tuning `CONFIG.music`:

```js
CONFIG.music = { volume: 0.10, fade: 2.0 };   // discreet, 2 s fades
ASSETS.sounds.music = "data:audio/mpeg;base64,…";
```

A game played *on* the music adds the track's tempo to the same block and drives
its action with [`Beat`](#beat--the-musical-clock):

```js
CONFIG.music = { volume: 0.10, fade: 2.0,     // …plus the grid
                 bpm: 128, beatOffset: 0.43, loopBeats: 64 };
```

Nothing else to wire: `startGame()` calls `Music.start()`, which is a no-op
when the game ships no `music` clip.

**One track, several beds.** What loops is a **section** of the track, and by
default that section is the whole file at speed. Name another one and the same
file becomes a different bed:

```js
Music.play({ from: 76, length: 36 });                       // a stretch of it
Music.play({ from: 0, length: 40, rate: 0.85, gain: 0.5 }); // quiet and slower
```

| field    | what it is                                                     |
| -------- | -------------------------------------------------------------- |
| `from`   | seconds into the file the section starts (0)                   |
| `length` | how many seconds of it loop (to the end of the file)           |
| `rate`   | playback speed, which pitches it with it (1)                   |
| `gain`   | a multiplier on `CONFIG.music.volume` (1)                      |
| `fade`   | this section's own crossfade, in seconds (`CONFIG.music.fade`) |
| `seam`   | loop ON THE BAR, crossfading over this many seconds (off)      |

A window past the end of the file is clamped to what is there, so `from` alone
is enough. The section is what the crossfade loops — reaching its end IS the
seam, and it fades out and back in like any other pass — and **switching
section crossfades** rather than cutting, so a biome change is not a restart.
Asking for the section already playing does nothing at all, so a game may call
`Music.play` on every `reset()`.

Three ways in, and the difference matters once per round:

| call              | what it does                                                   |
| ----------------- | -------------------------------------------------------------- |
| `Music.arm(sec)`  | the section from now on, nothing audible yet                   |
| `Music.start()`   | make what is armed play — the motor's own call, once per round |
| `Music.play(sec)` | both: switch the running bed to this section                   |

A section already in force is left alone, so a replay of the same level does
not restart its bed — except a section that carries **`top: true`**, which
`start()` plays from its top every round. That is for a round WRITTEN on its
stretch of the song (`games/chainring`: the rings are dealt against it and the
clock is its length); `play()` never restarts, whatever the section says.

`startGame()` arms `CONFIG.music.round` **before** `Game.reset()` and calls
`start()` after it, so a game that picks its own stretch in `reset()` simply
wins and nothing was scheduled in between for the switch to fade out.
`CONFIG.music.round` is there for a game whose round always plays the same
window without code; `CONFIG.music.menu` is the **web shell's** — the section it
plays over the menu, the level map, the panels and the pause card, which is
where a quiet, slower window of the game's own track belongs. A game that
declares no `menu` keeps silent menus, which is the twelve others.

`games/arcider` is the reference: a three-minute track, one 28–36 s window per
biome named next to that biome's palette, and the track's own opening 40 s at
`rate: 0.85, gain: 0.5` under every menu. A playable has neither biomes nor
menus, so it embeds a short cut of that same track and plays the whole of it.

**[MUSIC.md](MUSIC.md) is the procedure** — how to find a track's seams, how to
cut the two files, what to write where, and which of the thirteen this can be
replicated on. Read it before cutting a game's bed into sections.

Two more things the module takes care of:

- **Volume.** The bed hangs off its own master gain at `CONFIG.music.volume`
  (default `0.12`). Keep it around `0.10` — it must never fight the sfx or the
  callouts. `endRound()` ducks it to 30 % so the end-screen
  reveal is read in silence, and the next `startGame()` lifts it back (as does
  the web shell's MENU).
- **A pleasant loop.** The track is *not* required to be a seamless loop. The
  same decoded buffer is re-scheduled every `duration - fade` seconds and each
  pass fades in and out over `fade`, so the tail of one pass crossfades into
  the head of the next: no click at the seam, and the first pass fades in
  instead of slamming on. Passes are queued a few seconds ahead against the
  WebAudio clock, so the seam stays sample-accurate even while the rAF loop is
  paused. With `bpm` + `loopBeats` set, the wrap is `loopBeats` beats instead of
  `duration - fade`, so the pulse crosses the seam without shifting — and the
  crossfade is whatever is left of the buffer past that point.
- **A seam on the bar**, for a section cut on whole bars. The plain wrap above
  starts the head `fade` seconds early, so its beats fall between the tail's
  and the loop's first downbeat is faded in from nothing. A `seam` (on the
  section, or on `CONFIG.music` for every section of the game) loops the other
  way: `length` IS the loop and every pass advances by exactly that much, and
  the crossfade lasts `seam` seconds and ENDS on the loop point — the outgoing
  pass plays the bars leading up to `from + length`, the incoming one the bars
  leading up to `from` (its pre-roll), both on equal-power curves, so the level
  holds through the seam and the downbeat lands once, at full level. With no
  pre-roll to take, the rest is taken after the loop point; a whole file at
  speed, with room on neither side, keeps the plain wrap.
  A gridded section (`bpm` + `beats`) loops on its beats, and a playable's
  cut, cut one seam early, names its window in `CONFIG.music.cut` — which is
  what a `null` section plays, and which the web build drops.
  `tools/lab/loop-points.mjs` says which lengths of a window loop cleanly;
  every game uses it (`seam`: two beats of its track). See
  [MUSIC.md](MUSIC.md#the-seam--looping-on-the-bar).

`Music.pause()` / `Music.resume()` are already wired to
`visibilitychange` and to MRAID's `viewableChange`: they ramp the bed down and
suspend the audio context, which freezes its clock so the loop resumes exactly
where it stopped.

Encode small — the bed plays under everything, so mono 64 kbps is plenty:

```bash
ffmpeg -i track.mp3 -ac 1 -ar 44100 -b:a 64k music.mp3   # ~30 s ≈ 240 KB
node tools/lab/embed-asset.mjs music.mp3 --key music
```

### `Beat` — the musical clock

For a game whose action is written on the music: rings that land on the kick,
obstacles that arrive on the bar, a jump you time to the snare. Declare the
track's grid in `CONFIG.music` and the engine hands the game a clock in **beats**
that is locked to the audio actually playing:

| field        | what it is                                                |
| ------------ | --------------------------------------------------------- |
| `bpm`        | tempo of the track                                        |
| `beatOffset` | seconds from the start of the file to its first beat      |
| `loopBeats`  | beats of the file the loop keeps (a whole number of bars) |

```js
Beat.on()             // is a tempo configured
Beat.beats()          // musical time in beats since the track's beat 0
Beat.period()         // seconds per beat
Beat.seconds(beats)   // beats -> seconds (timing windows, durations)
Beat.next(div)        // next grid line; div slots per beat (1 = beat, 4 = 16th)
Beat.pulse(div)       // 1 on the grid line, falling to 0 before the next one
Beat.locked()         // riding the audio clock rather than its own dt clock
Beat.at(ms)           // beats() at a performance.now() timestamp: the instant of a tap (p.t)
Beat.latency()        // seconds this device takes to play a sound, as the clock sees it
```

The pattern is: schedule on the grid, then interpolate. Give an entity the beat
it must arrive on and derive its position from `Beat.beats()` every frame —
never accumulate its own timer, or it drifts off the music within a few bars.

```js
// launch everything that must arrive one flight from now
while (nextSlot - FLIGHT <= Beat.beats()) { spawn(nextSlot); nextSlot += 1; }
// …and place it: p reaches 1 exactly on its beat
var p = clamp((Beat.beats() - e.born) / e.span, 0, 1);
```

Grade the player in beats too, so a timing window means the same thing at any
tempo — `0.19` of a beat is 89 ms at 128 BPM — and **at the instant the finger
landed, not at the frame in progress**:

```js
function onDown(p) { var now = Beat.at(p.t); /* …Math.abs(e.hit - now)… */ }
```

Every pointer event carries `p.t`, the touch's own timestamp in the clock of
`performance.now()` (the time the handler ran, for a synthetic or a keyboard
tap). A touch is stamped by the system as it happens and handed to the page
when the main thread is free, which on a phone busy drawing is a frame later:
`Beat.beats()` in the handler is the clock of the LAST frame, so the grade
moved with the frame rate. `Beat.at` carries the clock to the stamp.

**The clock is the clock of what is HEARD.** `AudioContext.currentTime` is the
audio being handed over, and a phone plays it some time later — 20 ms on one
model, 150 on another, 250 through a wireless headset. Locked on `currentTime`,
the clock ran ahead of the music by that much: the ring landed and its kick
came afterwards, so a player tapping on what they hear was graded late by the
phone's own delay, on some models past the widest window. The delay is read off
the context (`outputLatency` + `baseLatency`, the output timestamp where a
browser has no `outputLatency`), smoothed over half a second, capped at half a
second, and taken out. What cannot be taken out is the delay of a sound played
IN ANSWER to a tap: play it first in the handler, before anything that costs
(`games/chainring`, `popRing`). `?perf=1` prints the delay the device reports
(`audio 142ms`) and how long the last press waited for its handler (`tap 31ms`).

Two details make it usable in an ad:

- **It never waits for the music.** The clock runs off `dt` from the first frame,
  so the game is on-beat even when the track never decodes — or when the creative
  is muted, which is the common case.
- **It corrects instead of snapping.** The phase error against the WebAudio clock
  is folded to the nearest beat and walked out at half a beat per second, so
  locking on (and coming back from a backgrounded tab) stays invisible and
  nothing in flight jumps.
- **It only rides a bed playing the whole file at speed.** A section with an
  offset or a rate moves every beat of the track, so `Music.beatOrigin()` is 0
  there and the clock runs off `dt` — the very path a muted creative takes,
  which is why a game on the beat and a bed per biome do not mix.

Measuring a track: run a beat tracker, or find the first kick's attack on the
waveform (`beatOffset`) and count the bars the loop should keep. Check that
`loopBeats * 60 / bpm` is a shade **shorter** than the file — the remainder is
the crossfade. `games/chainring` is the reference implementation: 128 BPM,
`beatOffset` 0.43 s, 64 beats of a 30.77 s file.

### `Ad`

```js
Ad.whenReady(cb)        // MRAID ready, or immediately when standalone
Ad.openStore()          // the ONLY way out — wire every CTA to it
Ad.track(event, data)   // logging stub; swap for a network SDK if needed
Ad.watchVisibility()    // pauses the loop while the ad is off-screen
```

## The animated how-to-play demo

`CONFIG.intro.demo` picks one of five pure-CSS animations, drawn with a
fingertip inside a small stage:

| Value   | Shows                                                                   |
| ------- | ----------------------------------------------------------------------- |
| `tap`   | A finger tapping a pulsing target ring.                                 |
| `hold`  | A finger held down while the target charges.                            |
| `drag`  | A finger sliding along a dashed track.                                  |
| `swipe` | A finger flicking across, with a direction arrow.                       |
| `aim`   | A finger sweeping at the bottom while a dotted beam pivots at a target. |

Add a variant by adding a `.demo-<name>` block to the stylesheet — the markup
already carries every piece (`.demo-target`, `.demo-hand`, `.demo-track`,
`.demo-arrow`, `.demo-beam`).

`.demo-hand` is `assets/motor/svg/finger.svg`, turned 180° so the index finger points
up and inlined in the motor stylesheet as a `data:image/svg+xml` background.
Every game shares it — never replace it with a hand of your own. Its fingertip
sits at the **top edge** of the box, so a variant that has to reach a target
moves the whole element (`transform: translate…`) rather than resizing it.

### On a desk, the stage clicks — and the copy says "click"

The finger is the truth on a phone and a lie on a desk, so the stage is acted
for the device (`Demo`, packages/shell/shell.js). A desk is a device whose main
pointer hovers and is precise — `(hover: hover) and (pointer: fine)`, followed
live (`Desk`, packages/engine) — and the answer is one class, `is-desk` on
`<html>`; `?desk=1` / `?desk=0` forces it for a bench. On a phone nothing
changes. On a desk:

- **the finger becomes a mouse cursor** on the very same choreography —
  `.demo-cursor`, a child of `.demo-hand`, so it rides the SKIN's keyframes and
  is painted over whatever the hand carries in its `::before` (stratideck's
  card) — and **every click leaves a wave** off its tip (`.demo-click`);
- **a game played with the keyboard alone** (`arcider`, `triverse`) hides the
  finger and presses its keys where it was (`.demo-keys`, one `.demo-key` per
  key, classed `key-<name>` and `k<i>`);
- **the legend** under the stage (`.demo-legend`, inside `#intro-demo`, so it
  travels into the web shell's Help card) names every control: key caps, "or",
  and each mouse action drawn as the house button with its pictogram.

What the desk plays with is `CONFIG.intro.desk`, the game's own word, one row
per control:

```js
desk: [{ keys: ["space"], mouse: ["click"] }]       // SPACE or [click]
desk: [{ mouse: ["aim", "click"] }]                 // [aim] [click]
desk: [{ keys: ["left", "right"], does: "Change path" },
       { keys: ["up"], does: "Jump" }]
```

`keys` are named (`left right up down space`) or printed as written (`"Q–Y"`);
`mouse` are actions — `aim click hold drag grab`, `grab` reading *Click, hold
and release*. `does` is English and translated by `web.copy.fr.strings` (the
copy desk lists it as *Desk control*); the key names and the actions are the
motor's own words and the web shell translates them. **The first row decides
the stage**: any mouse in it and the cursor acts, keys alone and the keys do.
Left out, the field follows the gesture — SPACE or a click for `tap`, SPACE or
a hold for `hold`, the arrows for `swipe`, *Click, hold and release* for
`drag`, aim and click for `aim`.

**The wave is timed by two tokens set beside the hand**: `--click-dur` (the
hand's cycle) and `--click-at` (when in it the click lands), 1.6 s and 0.6 s for
the motor's own `handTap`. A choreography that clicks more than once gives
`.demo-click` keyframes of its own (`games/bouncetry`, `games/marshmelt`,
`games/slipdeck`), and a stage that already has a wave at the fingertip stands
the motor's down (`games/vipera`, `games/orbinity`, `games/chainring`,
`games/gearball`). A hand that turns about a point turns its cursor back so it
stays upright (`games/radiam`). The keys are timed on the motor's `keyTap` /
`keyHold`, or on keyframes of the SKIN's written on the two states motor.css
spells out (`games/arcider`, `games/triverse`).

**The words follow the device too.** A desk has no tap: `Desk.words` rewrites a
finished string — "Tap to play" → *Click to play*, "Touche un cadenas" →
*Clique sur un cadenas*, "Tape en rythme" → *Clique en rythme* — stepping over
markup, and in French touching only the imperative ("une bille touche un
anneau" stays). `Lang.t` runs it on everything it returns, the intro sentence
goes through it, and every string table of the web shell is passed through
`Desk.table` where it is defined — so a game writes "Tap" and is right on both
devices.

## Theming — the SKIN block

A game's stylesheet is **the motor stylesheet, unchanged, plus one skin block at
the end**:

```css
  /* =========================================================================
     SKIN — CHAINRING. Everything above is the shared motor stylesheet; the
     theme lives in the :root tokens and only these rules are game-specific.
     ========================================================================= */
  :root { --bg:#0a0e24; --accent:#3aa0ff; --cta-a:#ff8fab; --cta-b:#ff3d6b; }
  html, body { background:radial-gradient(…); }
  #intro-title { /* a gradient-text title, for instance */ }
```

Tokens available: `--bg`, `--text`, `--muted`, `--accent`, `--cta-a`, `--cta-b`,
`--cta-text`, `--danger`, `--gold`, `--good`, `--panel`, `--panel-line`.

`--scale`, `--hud-h`, `--cta-h`, `--inset-top` and `--inset-bottom` are written
by the engine at runtime; never set them by hand.

Keep the block header starting with `SKIN — ` : that marker is what
the build uses to tell your CSS from the motor's.

### The button — one component, and a skin never restyles it

Every button of the motor, of the web shell and of the casual front is the
BUTTON block of `packages/shell/motor.css`, and it is **one material, the
jelly** of `lab/mobile-button.html` (theme *Jelly*, colours *The game's*,
icons *Painted · white*, icon button *Round*, highlight *Ring*). A translucent
body in the button's colour, a frame of that colour darkened, a lip under it
the button is pressed onto, a film over its top half, a wet streak under its
top edge that ends on a glint, light coming back up its bottom edge, and **a
white ink on a stroke of the button's own colour**. It wobbles under a pointer
and bounces under a finger (`Jelly` in `packages/shell/shell.js`: a script
animation on `scale`, laid over whatever the button is doing). No backdrop
blur anywhere, on a desk either.

**A button is ONE colour and the colour says what it does.** Everything else
is derived from it by `color-mix()`, so a state is that colour changed and
nothing rewritten:

| token         | the role                                       | default                                    |
| ------------- | ---------------------------------------------- | ------------------------------------------ |
| `--k-go`      | the one to press, and whatever is picked or on | the SKIN's `--cta-b`                       |
| `--k-neutral` | an answer that is not the offer, an icon alone | `#46527f` tinted 30 % by the SKIN's accent |
| `--k-buy`     | a purchase                                     | `#ffb326`                                  |
| `--k-ad`      | an ad offer                                    | `#a35bff`                                  |
| `--k-danger`  | what destroys or takes away                    | `#ff4458`                                  |
| `--k-off`     | cannot act now                                 | `#8e94aa`                                  |
| `--k-xp`      | the xp ring of the level button                | `#ffd43b`                                  |

A game gets its colours for free and writes no button rule of its own. Two
exceptions, both one line in the SKIN's `:root`: a game whose CTA is a red
names another "go" (`--k-go`: blight's violet, gearball's cyan), since red
reads as danger, and a game whose "go" is within 36 degrees of the ad's purple
moves the ad to teal (`--k-ad:#12b3bf`: arcider, blight, echomaze, orbinity).

The material itself is a chain of custom properties declared on
`.btn, button, .kb`, read by every control of the shell and of the front:

| token                             | what it is                                                            |
| --------------------------------- | --------------------------------------------------------------------- |
| `--kb-base`                       | IN: the role's colour (`var(--k-go)`…)                                |
| `--kb-h`                          | IN: the control's height, the unit every measure is a fraction of     |
| `--kb-fill`                       | OUT: the `background` (film and glint, gloss, body)                   |
| `--kb-bd`                         | OUT: the frame's colour (`border:var(--btn-edge) solid var(--kb-bd)`) |
| `--kb-sh`, `--kb-sh-on`           | OUT: the `box-shadow` at rest (rim, glow, lip) and pressed            |
| `--kb-lip`                        | OUT: how far the press goes down (`translate:0 var(--kb-lip)`)        |
| `--kb-st`, `--kb-ink`, `--kb-ico` | OUT: the ink's stroke colour, the same as shadows, on a pictogram     |
| `--kb-hi`, `--kb-lo`, `--kb-edge` | OUT: the colour lit, dimmed, and its dark edge                        |
| `--kb-arc`, `--kb-arc-d`          | OUT: the streak's thickness and how far in it floats                  |

A control that is not a `.btn` sets the two IN values and reads the OUT ones;
a node that is not a `<button>` takes the class `kb` to get the chain, and
`kb-arc` gives any control the streak (its `::before`) and the wobble. The
press and the hover move the button with the `translate` property, never
`transform`, so a rule that positions a button with a transform keeps it.

**A button is bigger than its box, and nothing may cut it.** Under it stand
its lip and the lip's shade (7 % of its height plus 4 px), and a press bounces
it out to 1.14 of its width and 1.11 of its height. A box that scrolls or
hides its overflow cuts whatever passes its edge, so two things hold:

- **A scroller keeps `--kb-room` (12 px) around what it holds**, given as
  padding and taken back as a negative margin, so nothing moves: the fixed
  card's body (`.mt-card.fixed .mt-body`), the plain panel body
  (`.web-pbody.plain`), and the guide's nav, pinned to the edge that cuts,
  carries the room under its own buttons. A sheet's body already pads 26 px.
  A new scroller that holds a button does the same.
- **The wobble is fitted when it is played** (`Jelly`, `fit`): the room left
  around the control, down to the nearest box that clips on each axis, scales
  the keyframes down, their shape kept. A control with room plays the bounce
  in full, a bar as wide as its card moves by the 12 px its scroller keeps,
  and one with no room at all stays still.

The *Check the buttons* of `lab/mobile-theme.html` reads a build for what is
left: a button cut at rest, or one held to under a quarter of its bounce.

Two things are decided by what the engine can do, and none by the game. **The
ink's outline** is a real stroke where the engine is known to paint it under
the fill (`paint-order` on HTML text, tested through `light-dark()`) and
eight shadows elsewhere. **The derived colours** need `color-mix()`: a
WebView without it, under a playable, keeps the colour flat in a dark frame,
same shape and same press.

**The pictograms of the buttons are painted** on the web target: sixteen white
enamel pieces chosen with the material, published by
`node tools/lab/button-art.mjs` from `lab/mobile-button/` to
`assets/image/shell/btn-<role>.webp` and injected as
`CONFIG.shellArt.btn<Role>`. `bicon(name)` in `packages/webshell/menu.js`
asks for the painted twin and falls back to the stroke; it is for a button's
own pictogram only — `icon(name)` is unchanged everywhere else. A playable
ships none of them.

The list of buttons that exist — icon, text, level, consumable, boolean,
notify, buy, ad, step — and their one example of each state is
`lab/mobile-button.html`; a change to the material is tried there first and
ported by rewriting the chain above, with `packages/front-casual/kit.css`
(`.cz-mt-jelly`) and `topbar.css`, which read it.

| class             | what it is                                                                             |
| ----------------- | -------------------------------------------------------------------------------------- |
| `.btn`            | the button: rest, hover, pressed, `disabled` (off)                                     |
| `.btn-sm/.btn-lg` | the sizes; medium is the default                                                       |
| `.btn-shiny`      | the one to press — a ring leaves its edge                                              |
| `.btn-danger`     | the destructive one                                                                    |
| `.btn-icon`       | an icon alone: round, neutral, the game's "go" when `.btn-shiny`                       |
| `.btn-plate`      | neutral, on a word — the choice that is not the offer (MENU, CANCEL, a bet)            |
| `.btn-switch`     | off / on, read off `aria-pressed`                                                      |
| `.btn-pub`        | an ad: the play glyph, `.btn-txt` (`<b>` the line, `<i>` "watch an ad"), `.btn-reward` |
| `.btn-buy`        | a purchase: a word, then `.btn-badge` — the price, as the button's own right end       |
| `.btn-wide`       | the width of its column; a long label may take a second line                           |
| `.is-off`         | looks off and still answers, so the refusal can be said by `Notify`                    |

The component never transforms the case: a label is written in normal case and
reaches the button through `upper()` like every other word on screen. The
height is the unit (`--btn-h`, 74px) and everything else is a fraction of it.

## Keeping the motor shared

```bash
node tools/build/build.mjs           # reassemble every game from packages/
node tools/build/build.mjs --check   # assert the artifacts match their sources
```

It compares, byte for byte, script sections 3/4/5 and 7 plus the whole
stylesheet above the `SKIN —` block. Run it after editing the template (to push
the change out) and before shipping (to catch a fix that was made in one game
only). If a game genuinely needs different engine behaviour, add it to the
template behind a `CONFIG` flag and re-run `--fix`.

## Rules of the motor

- **Do not fork sections 3, 4, 5 and 7.** They are identical byte-for-byte
  across games, which is what makes a fix in one game applyable to all. Need a
  new gesture or effect? Extend the engine module and carry it back to the
  template.
- **Never read `window.innerWidth`** in game code — use `view` and `Layout`.
- **Never hard-code a y coordinate** for the play area — derive it from
  `Layout`.
- **No `shadowBlur` in per-frame canvas drawing.** Pre-render sprites once
  (see Blight's cached bubbles) or fake glow with concentric circles
  (see Chainring's ball).
- **All timing in seconds** (`dt`), never frames.
- **Every CTA goes through `Ad.openStore()`.**
- One self-contained HTML file, no external requests, under 5 MB
  (`node tools/build/check-size.mjs`).

## Reference implementations

- [`games/chainring/`](../games/chainring/index.html) — timing tap, combo
  multiplier, chain-reaction payoff, `onTimeUp` sudden death, 6 stat rows.
- [`games/blight/`](../games/blight/index.html) — drag-to-aim
  with a trajectory preview, hex grid, cached sprites, an embedded background,
  pressure rows and a danger line.
- [`games/orbinity/`](../games/orbinity/index.html) — orbital slingshot: a
  constant-arc-length ribbon trail, procedurally generated planet sprites, a
  cached starfield, gravity fields that curve a shot, a landing hint that
  integrates the *same* step function as the simulation, a snake whose girth and
  palette follow the combo tier, spawn placement that avoids the flight path,
  and a combo that dies on a wall bounce or on stalling.

They all use the same sections 3/4/5/7. Diff them to see exactly how little a
game has to own.
