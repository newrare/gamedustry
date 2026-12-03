# MUSIC — one track, several beds

How a game gets more than one bed out of a single music file: a different
stretch of it per biome, per level band or per mode, and a quiet, slower window
of the same track under the menus.

`games/arcider` is the reference; `games/blight`, `games/bouncetry`,
`games/echomaze`, `games/gearball`, `games/radiam`, `games/slipdeck`,
`games/spinshock`, `games/triverse`, `games/vipera` and `games/orbinity` followed.
This document is the procedure for the other eight — read it before touching a game's music,
and update the state table at the bottom when one lands.

The API itself is in [ENGINE.md](ENGINE.md#music--the-background-bed); the asset
pipeline is in [ASSETS.md](ASSETS.md#a-long-track-assetsaudiomusicembed-and-webmusic).
This is the *why* and the *order of operations*.

______________________________________________________________________

## The problem it solves

A bed is the one asset a player hears for the whole session, and until arcider
every game had exactly one: a ~30 s loop, embedded once, played identically in
every round of every level. Two things are wrong with that once a game is a
*game* rather than a creative:

- **thirty levels on one loop wears out.** The climb changes sky, palette and
  difficulty every six levels and the music did not move at all.
- **the menus were silent.** A playable's music starts with the round because
  there is nothing in front of it but an ad's title card. A finished game has a
  menu, a level map, three panels and a pause card in front of that round, and
  silence over all of them reads as a build with its audio broken.

The obvious fix — one file per biome plus one for the menu — is six files where
there was one, in a creative with a 5 MB budget. So instead: **one file, and
the motor loops a window of it.** Six beds, zero extra bytes.

## The model

What loops is a **section**: `{ from, length, rate, gain }`, seconds into the
file and how many of them. The default section is the whole file at speed,
which is what the nine other games play and why nothing changed for them.

```js
Music.play({ from: 76, length: 36 });                       // a stretch of it
Music.play({ from: 0, length: 40, rate: 0.85, gain: 0.5 }); // quiet and slower
```

Three properties make this usable rather than a toy:

- **the section is what loops.** Reaching its end *is* the seam, and it fades
  out and back in over `fade` like any other pass — the same crossfade the
  motor has always used, so no window has to be cut to a bar.
- **switching section crossfades.** A biome change is not a restart: the passes
  in flight fade out under the new one. A player replaying a level never hears
  the music start again, because asking for the section already playing does
  nothing at all.
- **a window past the end of the file is clamped** to what is there, so `from`
  alone is a valid section.

Volume lives in two places on purpose: `CONFIG.music.volume` is the bed's level
and the master gain owns it (that is what `duck` and `pause` move), while a
section's `gain` multiplies it on the **pass**. That is what makes a switch
between a loud round bed and a quiet menu bed one crossfade instead of a ramp
across both.

## Two targets, two amounts of the same track

A playable is one file an ad network downloads before it can show anything, and
it has neither biomes nor menus — `CONFIG.level` is 0 there and the web shell
does not exist. A three-minute bed in it would be ~1.9 MB of base64 for
material it can never reach. So the two targets ship different amounts of the
same track:

| target                    | what ships                                                  |
| ------------------------- | ----------------------------------------------------------- |
| playable                  | the **short cut** embedded in `ASSETS.sounds.music`         |
| web (site, itch), android | the whole track, from `assets/audio/music/embed/<name>.mp3` |

The web one is a manifest key and nothing else — `"web": { "music": "arcider.mp3" }` — and the builder *swaps* the game's own ASSETS entry for
it rather than adding a second, so the site never carries a music file nothing
fetches. Three folders, three jobs:

| folder                      | what it is                                                      |
| --------------------------- | --------------------------------------------------------------- |
| `assets/audio/music/`       | the **masters** (192 kbps stereo) — they ship nowhere           |
| `assets/audio/music/embed/` | the **shipping cut** — committed, never re-encoded by the build |
| `ASSETS.sounds.music`       | the playable's cut, base64 in `game.js`                         |

`assets/audio/music/embed/` follows the same contract as `assets/image/embed/`,
`assets/motor/font/` and `assets/audio/sfx/`: a ready-to-ship input rather than
a build output, so `tools/update.mjs` stays fast and a rebuild can never
silently re-compress the music.

______________________________________________________________________

## The procedure, per game

### 1. Check there is a track to cut

The strategy needs a master longer than one loop. Six of the thirteen masters
are ~30 s, which is one bed and nothing else — those games need a **longer
track from the music model first**, and that is a separate request.

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 assets/audio/music/<slug>.mp3
```

Rule of thumb: **~30 s per section**, so five sections want ≥ 150 s plus the
menu's window. Under ~90 s, cut two or three sections rather than five —
windows shorter than ~20 s loop too tightly to sit under a round.

### 2. Find the structure, don't guess it

The entry points want to land on the track's own seams — where the arrangement
changes — and the menu's window wants its calmest stretch. Both are measurable.
Per-second RMS, printed as a profile:

```bash
ffmpeg -v error -i assets/audio/music/<slug>.mp3 -ac 1 \
  -af "asetnsamples=44100,astats=metadata=1:reset=1,\
ametadata=print:key=lavfi.astats.Overall.RMS_level:file=/tmp/rms.txt" -f null -
```

Read it in 5 s buckets and the shape of the track is on the page: the quiet
intro, the breakdowns (a bucket 2–3 dB under its neighbours), the last full bar
and the fade-out. For arcider that was: intro 0–12, body from 12, breaks at
64–75 and 120/127, music proper ending at 177.7 with a tail to 179.5.

Then, at 0.25 s resolution over the last few seconds, find where the fade
begins — **the section must not include it**, or every loop dips before the
seam:

```bash
ffmpeg -v error -ss <end-8> -i assets/audio/music/<slug>.mp3 -ac 1 \
  -af "asetnsamples=11025,astats=metadata=1:reset=1,\
ametadata=print:key=lavfi.astats.Overall.RMS_level:file=/tmp/tail.txt" -f null -
```

Three rules for laying out the windows:

- **one per look the game already has** — biome, level band, mode. Never invent
  a musical structure the player cannot see. A game with no biomes still has
  five: the level map names them on its own card (`Warm-up`, `Pressure`,
  `Squeeze`, `Overdrive`, `Meltdown`, six levels apiece). `games/echomaze` and
  `games/blight` both ride those, and they go one better, which is the stronger
  version of the same rule: one `CONFIG.bands` table carries the band's painted
  scene AND its stretch of the track on the same line, indexed by the level in
  `reset()`, so the picture and the bed can only ever turn over together.
  `games/radiam` is the same table under its own name — its five worlds were
  already a row apiece in `ladder.biomes`, so the scene and the window joined
  the palette that was there rather than a second table being invented.
- **the windows climb with the game.** arcider's five walk up the track as the
  map walks up the climb: DUSK enters at 12 s, NIGHT at 142 s.
- **the menu gets the track's own opening.** It is the calmest stretch of
  almost every track, it is written to start gently, and it is the one section
  the player hears before anything else.

These numbers are picked by measurement and then **checked by ear** — the
analysis says where the seams are, not whether a section is pleasant.

### 3. Cut the two files

```bash
# the web target's bed: the whole track, trimmed before the fade-out
ffmpeg -i assets/audio/music/<slug>.mp3 -t <end> -ac 1 -ar 44100 -b:a 64k \
       assets/audio/music/embed/<slug>.mp3

# the playable's: the one stretch it plays — the first biome's window
ffmpeg -ss <from> -t <length> -i assets/audio/music/<slug>.mp3 \
       -ac 1 -ar 44100 -b:a 64k /tmp/music.mp3
node tools/lab/embed-asset.mjs /tmp/music.mp3 --key music
```

Mono 64 kbps is the house recipe and it is plenty: the bed plays at ~0.11 under
the sfx. Budget ~8 KB a second, ×1.33 as base64 for the playable.

### 4. Write it down in the game

`CONFIG.music` gains the menu's section; the round's sections live next to
whatever already varies:

```js
music: {
  volume: 0.11, fade: 1.8,
  menu: { from: 0, length: 40, rate: 0.85, gain: 0.5 }
},
```

`rate: 0.85` is ~2.8 semitones down, which is what makes the menu bed read as
*other* rather than as the round's music playing quietly; `gain: 0.5` is half
the level. Those two numbers are the whole "discreet menu" effect.

Then the round's own. In arcider it is a field on the biome, because a biome is
already one whole look:

```js
biomes: [
  { name: "DUSK", sky: "skySunset", music: { from: 12, length: 36 }, /* … */ },
  // …
]
```

and one line in `reset()` picks it:

```js
Music.play(CONFIG.level ? BIO.music : null);
```

**The `CONFIG.level` guard is not optional.** Without a level there is one
biome and only the short cut is embedded, so a window at `from: 76` would be
clamped into a 2 s loop. `null` means "the whole of what this build ships",
which is exactly right for a playable.

A game whose round always plays the same window needs no code at all:
`CONFIG.music.round` is armed by `startGame()` before `Game.reset()`.

### 5. Name the web track and bump the version

```json
"web": { "font": "orbitron", "music": "<slug>.mp3", "levels": { … } }
```

Touching a game's sources means moving its `version` in the same change — a new
bed and a menu that now plays is a **minor**, not a patch.

### 6. Build, then listen

```bash
node tools/update.mjs                 # artifacts, catalogues, size budget
node tools/lab/serve-site.mjs         # and play it
```

**Serve it — do not open the split build over `file://`.** Its assets load by
XHR, which Chrome refuses on `file://`, so every clip stays undecoded and the
bed reports itself as playing while scheduling nothing. Single-file builds
(`games/<slug>/index.html`, `dist/itch/`) embed data URIs and are fine.

What to check, in order: the menu has a bed and it is *quiet*; PLAY crossfades
into the round's without a restart; two levels in different biomes are audibly
different stretches; MENU from the end screen goes back to the menu bed; a
replay of the same level does not restart the music — unless the round is
written on its stretch and the section says `top: true` (`games/chainring`),
where the replay must open on the stretch's first bar.

______________________________________________________________________

## The seam — looping on the bar

A section loops for the whole of a round, so its seam is heard every thirty
seconds for minutes on end, and the default wrap is click-free without being
musical: the next pass starts `fade` seconds before the section ends, so its
beats land BETWEEN the tail's (a 32 s window with a 1.6 s fade at 120 BPM wraps
every 30.4 s, 60.8 beats), and the loop's first downbeat is faded in from
nothing on a linear ramp that dips the level half-way through.

A section that names a `seam` (seconds of the file — or `CONFIG.music.seam`,
for every section of the game) loops on the bar instead:

```js
music: {
  volume: 0.12, fade: 1.6, seam: 1,             // two beats at 120 BPM
  menu: { from: 72, length: 12, rate: 0.85, gain: 0.5 }
},
```

- **`length` is the loop.** Every pass advances by exactly `length`, so it has
  to be whole bars: then `from + length` is the same beat of the bar as `from`
  and the pulse never moves.
- **the crossfade ends on the loop point.** Over the `seam` seconds before it,
  the outgoing pass plays the bars that lead up to `from + length` and the
  incoming one plays the bars that lead up to `from` — its PRE-ROLL, read out
  of the file before the window — both on equal-power curves, so the level
  holds through the seam. The downbeat then lands once, at full level, in the
  pass that carries on, instead of twice or faded.
- **no pre-roll, then post-roll.** A window starting under `seam` seconds into
  the file takes the rest of the crossfade after the loop point, out of the
  music that follows `from + length`. A whole file at speed has room on
  neither side and keeps the plain wrap.
- **a gridded section loops on its beats.** One that carries `bpm` and
  `beats` (chainring's) wraps on `beats` beats whatever its `length`, and the
  beat-locked whole file (`CONFIG.music.loopBeats`) on those: what is left of
  the file past the loop is the post-roll. Its `seam` is two beats of ITS
  track — chainring's `bedFor` writes `seam: 2 * per` on every bed's section.
- **the playable's cut needs its pre-roll too.** It is cut one `seam` early
  (`-ss <from − seam> -t <seam + length>`) and `CONFIG.music.cut` names the
  window inside it — `{ from: <seam>, length }`. That is what a `null` section
  plays (the motor's `cutOf`), so `Music.play(CONFIG.level ? BIO.music : null)`
  is unchanged in every game; the web build, which ships the whole track,
  drops the field (`webMusic` in tools/build/build.mjs).

Which lengths are whole bars is arithmetic; which of them loop CLEANLY is not,
and the ear only hears an off-bar seam after the fifth loop. That is what
`tools/lab/loop-points.mjs` is for: it compares the spectrum and the onsets
around `from` with those around `from + L`, for every whole beat within a few
seconds of the length asked for, and prints the best first with what each one
is in bars.

```bash
node tools/lab/loop-points.mjs assets/audio/music/embed/<slug>.mp3 40 32 --bpm 120
```

Without `--bpm` it measures the tempo itself (`--tempo` prints it alone).
Pick the best-scoring WHOLE-BAR length and check it by ear, with three guards
that the rollout to every game used (2026-10-17):

- **never more than one bar longer than the window was.** Its end was put on
  an arrangement seam by ear; a length that runs past it into the next part
  loops the wrong music, however well its seam scores.
- **prefer an alignment inside the grid.** A candidate whose best frame sits
  at the edge of the ±150 ms refinement is a jump of the generator's grid or a
  false match; take it only when no candidate aligns on the beat or when it
  outscores them clearly (bouncetry's last window: 0.29 against 0.04).
- **a score is relative.** When every candidate of a window scores under ~0.1
  (pawko's ambient opening), keep the length that was there if it is whole
  bars.

Measured that way, most windows moved by a bar or two, and a few were not
whole bars at all: holepocalypse's third band was seventeen bars, and
bridgessa's sixteen-bar windows were measured at 105.5 BPM when the track runs
at 105.99 (eight bars are 18.117 s), so every loop slipped 0.17 s.

## Where the bed is ducked, and by how much

One place, for all thirteen: `endRound` in `packages/shell/shell.js` ducks to
**30 %** of the level over 0.8 s. The end screen is a reveal read in silence —
the title, then the score counting up, then a star and a stat row at a time,
each with a cue of its own — and the bed has to sit under all of it. It was
55 % and that was too loud.

Nothing has to put it back: `startGame()` and the web shell's MENU both
`unduck()`. Inside a round a game ducks its own moments (`spinshock` 0.25 under
a blast, `vipera` 0.3 for the beat), and the web shell's pause card ducks to
0.35 — the bed stays, quietly, because coming back is not a restart.

## Traps

- **A game on the beat needs a GRID on every section it plays.** `Beat` rides
  the audio clock through `Music.beatOrigin()`, and a section only has one when
  it carries its own `bpm` and `beatOffset` (seconds into the file of any
  beat) and plays at speed — then its first pass anchors the grid on its first
  beat and `beats` makes it wrap on a whole number of them. Without a grid an
  offset or a rate moves every beat of the track, `beatOrigin()` is 0 and the
  clock runs off `dt`: drift-free, but no longer locked to what is audible.
  Measure the grid on the SHIPPING cut, kick by kick (below): a generated
  track can jump its grid by a third of a beat across a breakdown.
- **One bed per biome is several files**, and only the playing one is
  decoded. `web.music` takes a table (`{ "music": …, "musicNova": … }`), every
  `music<Name>` key is a bed the motor decodes when a section names it as its
  `track` and lets go of once another one has taken over (`Sound.load` /
  `drop`, `Music.preload` to decode it while a level card is up). `chainring`
  is the one: five tracks, one per biome, plus its menu bed cut out of one of
  them.
- **The menu bed cannot start before a gesture.** No browser lets it. The web
  shell arms it on the first `pointerdown`/`keydown` on the page; the fade-in
  covers the delay. Do not try to start it on load.
- **`assets/audio/music/embed/` is committed.** It is not in `.gitignore` and
  it must not be: the build reads it and never writes it.
- **The size budget is the playable's, not the web build's.** `node tools/build/check-size.mjs` only scans `games/`, where the short cut
  lives. The web build's track is a cached file and the itch single-file build
  has no network limit to respect.

## chainring — five beds on the beat

chainring is written on the beat, so every stretch it plays has to carry its
grid, and each of its five biomes rides its own track (`CONFIG.beds`):

| biome   | track                | file                    | bpm    | first kick |
| ------- | -------------------- | ----------------------- | ------ | ---------- |
| Neon    | `musicNeon`          | `chainring-neon.mp3`    | 125.06 | 0.152 s    |
| Amber   | `musicAmber`         | `chainring-amber.mp3`   | 105    | 0.100 s    |
| Eclipse | `musicEclipse`       | `chainring-eclipse.mp3` | 125    | 0.145 s    |
| Glacier | `music` (+ the menu) | `chainring-glacier.mp3` | 125    | 0.145 s    |
| Nova    | `musicNova`          | `chainring-nova.mp3`    | 144    | 0.070 s    |

The first five levels of a biome each play a STRETCH, `[first bar, bars]`
cut on the track's phrase seams; the sixth plays the whole track, and its round
lasts the song. The menu is Glacier's soft passage (bars 53-68).

**The grid is measured, not read off the prompt.** The generator was asked for
120 / 105 / 124 / 132 / 140 BPM and delivered 125 / 105 / 125 / 125 / 144. The
measure that holds is TEMPLATE MATCHING: a kick cut from a clean beat of the
intro, correlated against every beat of the track, reports how far each real
kick sits from the grid. An onset or energy detector is fooled by sidechained
bass and syncopated basslines in the dense sections; the template is not.
Measured that way, Eclipse and Glacier each **jumped ~150 ms across a
breakdown** — the grid after it is not the grid before it — and their masters
were re-timed by taking 0.16 s out of the quiet passage (a 30 ms crossfade),
which puts every kick of all five within 25 ms of its grid. Re-measure on the
SHIPPING cut (`embed/`), since re-encoding moves the first kick by a few ms.

## Where each game stands

Every game below loops on the bar (`seam`, two beats of its track) since
2026-10-17, its windows measured with `tools/lab/loop-points.mjs` and its
playable re-cut with one seam of pre-roll (`CONFIG.music.cut`).

| game            | master     | embedded cut | sections                                                           |
| --------------- | ---------- | ------------ | ------------------------------------------------------------------ |
| `arcider`       | 182.5 s    | 36.1 s       | **5 biomes + menu**                                                |
| `blight`        | 179.1 s    | 36.0 s       | **5 map bands + menu**, one scene apiece                           |
| `echomaze`      | 171.4 s    | 36.0 s       | **5 map bands + menu**, one hall apiece                            |
| `slipdeck`      | 170.9 s    | 22.8 s       | **5 map bands + menu**, one table apiece                           |
| `marshmelt`     | 177.4 s    | 26.8 s       | **5 biomes + menu**, one scene apiece                              |
| `bouncetry`     | 177.8 s    | 30.5 s       | **5 biomes + menu**, one scene apiece                              |
| `chainring`     | 5 × ~3 min | 30.8 s       | **5 tracks**, one per biome: 5 stretches + the whole track, + menu |
| `gearball`      | 160.1 s    | 30.8 s       | **5 biomes + menu**, six machines apiece                           |
| `orbinity`      | 170.7 s    | 32.0 s       | **5 worlds + menu**, one sky apiece; the rift rides two phrases    |
| `pawko`         | 179.3 s    | 35.0 s       | **5 map bands + menu**, one scene apiece                           |
| `radiam`        | 181.2 s    | 29.5 s       | **5 worlds + menu**, one hall apiece                               |
| `spinshock`     | 182.0 s    | 23.0 s       | **5 bands + menu**, one dish apiece                                |
| `stratideck`    | 177.2 s    | 30.0 s       | **5 map bands + menu**, one camp apiece                            |
| `triverse`      | 174.7 s    | 31.1 s       | **5 biomes + menu**, one rule and one look apiece                  |
| `vipera`        | 176.9 s    | 33.0 s       | **5 biomes + menu**, one ground apiece                             |
| `holepocalypse` | 180.2 s    | 33.0 s       | **5 biomes + menu**, one fairway apiece                            |

A game with no `menu` section keeps silent menus and a single whole-file bed,
which is what the ten do today. Nothing about them changed when the sections
landed, and nothing has to change all at once.
