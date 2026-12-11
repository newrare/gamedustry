# Videos

Every game gets the same set of videos, made by one tool from its own
material: `node tools/video/video.mjs <slug>`. This file says which video goes
where, why each is cut the way it is, and how a game gets its set.

## What each platform asks for

Read on 2026-12-08 from the platforms' own pages (sources at the foot).

| platform    | slot                       | hosting                    | format asked                                                                                                                                      | what the tool makes                                  |
| ----------- | -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Google Play | preview video              | a **YouTube** URL          | landscape or portrait, no black bars; only the first 30 s autoplay, muted                                                                         | `trailer` (16:9, < 30 s)                             |
| itch.io     | gameplay video or trailer  | a **YouTube** or Vimeo URL | no numbers given; shown in the page's side column and behind "Watch trailer"                                                                      | `trailer`, the same link                             |
| Poki        | animated thumbnail (hover) | an **mp4 upload**          | 1:1, 1080x1080 or more, 50 fps or more, 4 to 6 s, muted, under 100 MB                                                                             | `square` (5 s, 60 fps)                               |
| GamePix     | none published             | —                          | its submission guidelines ask for an icon and a cover, no video                                                                                   | nothing to upload                                    |
| CrazyGames  | preview video + covers     | an **mp4 upload**          | 15–20 s, silent, 1080p 16:9 AND 2:3, first frame the static cover, no bars, no text, no store or social icon; covers 1920x1080, 800x1200, 800x800 | `crazygames` (the two previews and the three covers) |
| YouTube     | the channel itself         | —                          | a 16:9 upload, and Shorts (9:16, under 60 s) for discovery                                                                                        | `trailer` and `vertical`                             |

On itch.io a browser game's page defaults to one column ("Auto" picks
*Hidden* for an embedded game), which hides the trailer: set the theme
editor's layout to **Sidebar** on every game that has one.

**A YouTube channel is needed**: Play and itch.io take a link, never a file.
One channel for the studio, one upload per game and language; the `vertical`
cut goes up as a Short.

What Play's rules put into the cut, all of them recommendations from its help
page except the ad rule:

- **no ads on the video** — monetisation off on the YouTube upload, or Play
  will not show it (mandatory); public or unlisted, embeddable, not
  age-restricted;
- the game **within the first 10 s** and at least **80 % real gameplay** — the
  trailer opens on play at frame one;
- **no finger, no call to action** ("Play now", "Download"), no ranking claim
  ("#1", "Best") — the end card carries the logotype, the character, the
  game's one sentence and the studio mark, plus the QR codes of the
  storyboard's `cta` (the site and the Discord today, the Play listing once
  it exists): a link and its name, never a sentence that asks. The site's
  code wears the studio mark in its middle and the Discord's the Discord
  logo, both encoded at level H so the logo hides nothing a phone needs; and
  every video with words carries the site's address (the mark and
  `newrare.app` on a pill) from its first frame to its last, in the
  bottom-left corner of the trailer and on the right of the vertical, under the world chip (user's
  call, 2026-12-09). That is the
  user's call (2026-12-08) against Play's recommendation, for the time the
  game has no Play page;
- **localised** — one video per language (EN, FR), each a YouTube upload of its
  own, linked from the listing of that language;
- the 1024x500 feature graphic is the video's cover on Play: it is the store
  card's `feature` format (`lab/store-card.html`), nothing to make here.

Poki adds: 2 to 3 scenes of 1 to 2 s, minimal text, the action centred for the
square crop, no cursor, and it should start from the static artwork.

**CrazyGames' previews** (`--format crazygames`, read on 2026-12-10 from
docs.crazygames.com/requirements/game-covers) are the montage's grammar with
nothing on it: about 16 s of play out of `montage.pool` (no level map), no
word, no sound, no card of links, between the cover held still for 1.2 s and
the same cover again — drawn at the same instant both times, so the hover
loop has no seam. `crazy-landscape` stands the phone in the middle with its
own picture blurred either side (no black bar); `crazy-portrait` (1080x1620)
crops the round to 2:3 around the action. **The covers are those first
frames**, scaled to the portal's sizes, plus a square one: what the player
sees on the tile is what the video opens on, by construction. The storyboard
needs nothing more than its `montage` block; `crazygames` in it retunes
`seconds`, `artIn`, `artOut` and `seed`.

## Two families: montages and cuts

**The montages say nothing** — no caption, no tagline: the game in motion,
cut on the music's beat, and a new video for every seed, closed by a 3 s card
of the logotype, the character and the `cta` QR codes. They are what is posted
today, many per game.

- **`short`** — 1080x1920, about 27 s of play (`short.seconds`, rounded to the beat) and the 3 s card, for **TikTok** and
  **YouTube Shorts**: phrases that change pace every few seconds — `flow` (a
  take at its own speed, a slow push-in), `slow` (a busy moment at 0.4x,
  frames blended, close on the action) — the level map once, and **one**
  `burst` (cuts of a beat or half a beat, each on a busy moment of another
  take, each with a punch-in) as the LAST phrase: a flurry of flashes reads as
  a finale, and at the start or three times over it read as noise (the user's
  call). The bitrate is capped (~40 MB) so a phone upload passes.
- **`long`** — 1920x1080, 64 s, for a **YouTube** gameplay video: mostly long
  stretches of play, the phone in the middle, the same picture blurred on
  either side.

A BUSY moment is read off the take's sound log (where the round fired the most
samples), so `tools/video/montage.mjs` knows no game. The storyboard's
`montage` block names the takes (`pool`, `map`), the tempo (`bpm`), the
track's stretches one seed after the other (`sections`), and `hud` (the
design px the round's HUD stands in, kept out of a zoomed frame whole rather
than cut).

```bash
make video GAME=vipera FORMAT=short COUNT=5     # seeds 1 to 5
make video GAME=vipera FORMAT=long SEED=7
```

The pilot's skill matters less here than variety: takes from every biome, a
late level where the screen is full, an early one where the snake is still
small, the map.

TikTok and Shorts specs (third-party guides, not the platforms' own pages):
9:16 at 1080x1920, H.264 and AAC, 30 or 60 fps; TikTok's phone upload is
capped near 72 MB on Android. Shorts run up to 3 minutes (YouTube, 2024 —
unverified here); 20 to 35 s is the length both feeds favour.

## The three cuts (with words, for later)

All three at 60 fps, from the same takes.

- **`trailer`** — 1920x1080, about 30 s, music and the round's own sounds. The
  phone stands in the game's desk scene (`-background-desk`), the round
  playing in it; a caption on the left (the game's store lines), the world and
  level on the right; the logotype opens big and settles in the corner; a
  zoom-through and a flash on every cut; an end card (logotype, character,
  tagline, the codes). The end card lands in 1.3 s and then holds still to the
  last frame — no fade to black, since a player stopped on the last frame
  shows it (user's call, 2026-12-09). For Play, itch.io and the YouTube
  channel.
- **`vertical`** — 1080x1920, the same cut with the round full-bleed and the
  caption at its top, under the HUD: the snake lives in the lower half. For YouTube Shorts (and TikTok, Reels — docs/MARKETING.md).
- **`square`** — 1080x1080, 5 s, silent, no word: the static artwork
  (`-background-phone`, the happy character, the logotype), two cuts of play
  framed on the action, back to the artwork, so the hover preview loops
  without a seam. For Poki. Rendered in English only: the only words in it are
  the round's own callouts.

The storyboard asks for at least **two biomes**, **the level map** and **late
levels** (where the burrow, the board or the sky is full): a video that only
shows level 1 sells a game that has nothing in it.

## How it works

`tools/video/` is the tool, `video/<slug>/` is what a game declares.

1. **Takes** (`shoot.mjs`): the game's web build (`dist/itch/<slug>/index.html`)
   in a headless Chrome under **virtual time** — the page's clock advances
   1/60 s between two captures, so a take is smooth whatever the machine.
   Chrome draws about three frames per step there, each moving
   `requestAnimationFrame`'s timestamp by 16.7 ms, so the motor would run
   three times too fast: the shooter hands every rAF callback
   `performance.now()` instead, and a take plays at the game's own speed. A
   take is either a **level** played by the game's **pilot**
   (`video/<slug>/pilot.js`, injected inside the Game module, publishing
   `window.__PILOT = { step, focus, report }`), after a `warmup` so the round is
   already full, or a **script** over the shell's screens (`open-map`,
   `scroll`, `tap-level`, `tap`, `play`, `home`), from a save written first
   (`progress`) and settled (`settle` waits until the save stops moving: the
   map plays the stars it is owed on arrival). The round's foot bar and the
   notices are hidden. The sound cannot be recorded under virtual time: every
   sample the engine starts is logged with its time, volume and rate, and the
   sample itself is kept. A take that is hurt is shot again on the next seed
   (`seeds`); the cleanest is kept. Takes stay in `dist/video/<slug>/takes/`
   and are reused while their spec, the pilot and the shooter are unchanged.
1. **Compose** (`compose.mjs` + `compose.html`): a canvas page at the video's
   size draws frame `f` as a pure function of `f` — the takes' frames, the art,
   the words, the transitions — and each frame is captured and piped to
   ffmpeg. The sound is the game's own track from `music.from`, under every
   logged sample laid back where it fired in the cut, and the house kit's `win`
   on the end card.
1. **The words read, and nothing stands on them.** Every caption, world chip
   and tagline sits on a dark, nearly opaque plate edged in the accent, so the
   round's own callouts never show through. The logotype and the character
   never touch a plate: before a frame is encoded, every third frame is drawn
   and the opaque part of those two pictures is tested against every word's
   box, and every word is measured in the face it is drawn in against the box
   drawn for it (a pill sized in one face and filled in another once spilled
   black ink onto the dark); one fault and the render stops, naming the second
   and the pieces. `--check` runs that test alone, in seconds — never beside a
   render, since both write the same `work/` folder. **The game's subject is
   never covered either**: the pilot's `focus()` (vipera's head) and a box
   round it (`subject` in the storyboard: `side`, `above`, `below`, design px)
   are marked on every frame, and no word, plate or picture may meet it. **On
   the trailer, no word stands on the phone at all** (user's call,
   2026-12-09: Orbitron's world names and a one-word line spilled onto the
   game): the caption's kicker and line and the world chip are each fitted
   to the column beside the phone — a world name of several words takes two
   lines first, then a wide face makes it smaller, never
   wider — and the check refuses any plate over the phone's frame. On the
   end card the codes stand under the sentence however many lines it takes
   and get smaller rather than run past their floor, and the check refuses
   any two of its blocks that meet (a three-line sentence once ran into
   spinshock's codes); the site's address meets nothing at all. A store
   line still too long at the floor (a kicker that is a sentence) is a copy
   fault, fixed in the game.

**Everything the video says is the game's**: the captions are `store.copy`
(by index in the cut), the end card's sentence is the intro tagline
(`CONFIG.tagline`, `web.copy.fr.tagline`), the world names are
`web.levels.bands`, the face is `web.font`, the colours `theme.accent`, the art
the painted masters, the music `web.music`. Correct a word in the game and
render again: nothing is typed twice.

Out, in `dist/video/<slug>/` (never committed), named by what a file is for:

| file                                        | format            | for                             |
| ------------------------------------------- | ----------------- | ------------------------------- |
| `<slug>-trailer-landscape-<lang>.mp4`       | `trailer`         | Google Play, itch.io, YouTube   |
| `<slug>-trailer-portrait-<lang>.mp4`        | `vertical`        | YouTube Shorts, with words      |
| `<slug>-poki-square.mp4`                    | `square`          | Poki's hover preview            |
| `<slug>-gameplay-portrait-<N>s-<seed>.mp4`  | `short`           | TikTok, YouTube Shorts, no word |
| `<slug>-gameplay-landscape-<N>s-<seed>.mp4` | `long`            | YouTube, no word                |
| `<slug>-crazygames-landscape.mp4`           | `crazy-landscape` | CrazyGames' 16:9 preview        |
| `<slug>-crazygames-portrait.mp4`            | `crazy-portrait`  | CrazyGames' 2:3 preview         |
| `<slug>-crazygames-cover-<shape>.png`       | `crazygames`      | CrazyGames' three covers        |

```bash
make video GAME=vipera                     # every format, both languages
make video GAME=vipera FORMAT=square       # one format
make video GAME=vipera IN=fr RESHOOT=map   # one language, one take shot again
make video GAME=vipera FORMAT=crazygames   # CrazyGames: both previews + the three covers
```

## A new game

The `game-video` skill (`.claude/skills/game-video/`) is the procedure. In
short:

1. Read the game: which levels are full, which biomes look most different,
   what its round's state is called.
1. Write `video/<slug>/pilot.js` — a look-ahead player in the game's own
   terms (vipera's is the reference: simulate the next second each way, score
   the futures, act on the best). `focus()` says where the action is (the
   square crop follows it), `report()` whether the take is clean.
1. Write `video/<slug>/video.json` — the takes, the cut, the square cut, the
   music's start (a stretch with energy: the game's own section table names
   them).
1. `node tools/video/video.mjs <slug> --shoot`, look at the takes, then render.
   Watch every video to the end before it is uploaded.

Two traps the third wave met:

- **The cut ends on the map** when the last level take keeps its subject in
  the middle of the phone: the end card's logotype lands there, and the check
  refuses it ("logotype over the subject").
- **Under virtual time a frame can get `dt = 0`** (several frames share one
  clock reading). A rule that compares a motion to `dt` — radiam's dial at
  rest, `moved < 0.6 * dt` — then never fires and the pilot scores nothing.
  The pilot wraps that test to skip `dt = 0` frames; the game is not touched.

## Sources

- Google Play, *Add preview assets to showcase your app*:
  <https://support.google.com/googleplay/android-developer/answer/9866151>
- Poki, *Your game page* (animated thumbnails):
  <https://developers.poki.com/guide/your-game-page>
- itch.io, *Designing your page* (video URL / trailer):
  <https://itch.io/docs/creators/design>
- GamePix, *Submission guidelines* (no video asset):
  <https://partners.gamepix.com/guidelines/submission>
