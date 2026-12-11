---
name: game-video
description: Make a game's videos — wordless gameplay montages for TikTok, YouTube Shorts and YouTube (many per game, one per seed), the 16:9 trailer for Google Play and itch.io, the 5 s square hover preview for Poki, CrazyGames' silent 16:9 and 2:3 previews and its three covers — with tools/video/video.mjs, from the game's own levels, map, art, words and sounds. Use when asked for a gameplay video, a trailer, a promo, a motion-design clip, a Poki animated thumbnail or a store video for a game in games/<slug>/, or to add a game to the video pipeline.
---

# Make a game's videos

The tool is `tools/video/` and the plan of record is [docs/VIDEO.md](../../../docs/VIDEO.md):
read it first — it says which platform takes which cut and why. A game's
videos are declared in `video/<slug>/` and nowhere else: `video.json` (the
storyboard) and `pilot.js` (the game's own player). `video/vipera/` is the
reference; copy its shape.

Never type a word for a video: captions are the manifest's `store.copy`
lines, the end card's sentence is the intro tagline, the world names are
`web.levels.bands`. A wrong word is fixed in the game (copy desk), then the
video is rendered again.

## 1. Read the game

Before writing anything, answer from the sources:

- **Which levels are full?** Read the level ladder and the biomes
  (`CONFIG.biomes`, `web.levels.bands` in the manifest, whatever the game calls
  its bands). The storyboard shows **at least two biomes**, **the level map**,
  and **late levels** — the last band or two, where the most elements are on
  screen. Pick biomes that look as different as possible.
- **What does the round's state look like?** The pilot runs INSIDE the Game
  module: find the names of the player's position, heading, the lists of
  things that come at it, the hit tests, the input handler (`onDown`,
  `onMove`…) and the death flag.
- **Where is the energy in the music?** The game's music sections
  (`CONFIG.biomes[].music`, `CONFIG.music`) name stretches by second; the
  trailer's bed starts at one with drive (`music.from`).
- **Does it have the painted art?** `assets/image/master/<slug>-title.png`,
  `-background-desk.png`, `-background-phone.png`, `-character-happy.png`. The
  tool refuses to run without them — never make a placeholder; tell the user.

## 2. Write the pilot (`video/<slug>/pilot.js`)

Injected by `shoot.mjs` before the anchor `return { reset: reset, update:
update, render: render,` (set `pilotAnchor` in video.json when the game's
return line differs — the anchor must be unique in the build). It publishes:

```js
window.__PILOT = {
  step: function () { … },          // called every 1/60 s of the round's clock
  focus: function () { return { x: …, y: … }; },   // the action, design px
  report: function () { return { ok: …, score: … }; }   // ok = a clean take
};
```

The pattern that works (vipera's): every step, **simulate the next second or
so several ways** with the game's own movement rule and its own hit tests —
keep going, act now, act later, act twice — score each future (a pickup is
worth its points, a hazard is a heavy loss weighted by how soon, staying
central is a small plus) and act only when the best future starts with acting.
Read the game's timers at the time the player would get there (save the round
clock, move it, restore it in a `finally`). A blind tapper makes a dull video;
a pilot that dies makes none.

`report().ok` false makes the tool shoot the take again on the next seed of
`seeds`.

## 3. Write the storyboard (`video/<slug>/video.json`)

- `takes` — one entry per shot. A level: `{ "level": 23, "warmup": 6,
  "seconds": 8, "seeds": [1, 2, 3, 4, 5] }` (the warmup is played, not kept,
  so the screen is already busy). The map: `{ "progress": 22, "seconds": 6,
  "before": [open-map, settle, home, wait], "script": [open-map, scroll,
  tap-level] }` — `progress` writes a climbed save, `settle` waits until the
  map has played the stars it owes, the script runs on the take's clock.
- `cut` — the trailer and the vertical cut: `{ take, in, len, caption }`,
  ~5 s a scene, about 25 s of play then `endCard` (3.5 s) — under 30 s in all,
  since Play autoplays the first 30. Open on the most spectacular level, then
  the map, then the other biomes.
- `square` — Poki's preview: `artIn` / `artOut` (the static art at both ends,
  so it loops), two scenes of ~1.7 s, `crop` (the square's side in design px)
  and `cropTop` (keep the HUD out of the crop). 4 to 6 s in all.
- `crazygames` — optional: CrazyGames' previews (`--format crazygames`) are
  cut from `montage.pool` with no word and no sound, and open and close on
  the cover; `seconds` (play, default 16: the whole must stay 15 to 20 s),
  `artIn` / `artOut` (1.2 / 1.0), `seed` (1). Nothing to write for a game
  that already has a `montage`.
- `music` — `from` (seconds into the track), `gain`, `sfx` (the samples' mix), and `file` (a path from the repo root) for a game with one track per band, whose `web.music` is an object (chainring); without it the default track is used.
- `cta` — the end card's QR codes, in order: `site`, `discord` (both read off
  the site's sources), `play` (the manifest's `android.appId`). Every format
  but the square. `site` wears the studio mark and `discord` the Discord logo,
  in level-H codes; the site's address also stays on screen the whole trailer
  (bottom-left) and vertical (right, under the world chip), drawn by the composer, nothing to set.
- `subject` — the box round the pilot's focus that nothing may cover (`side`,
  `above`, `below`, design px): set it to the game's main object, body
  included, so the check refuses a caption over it.

- `montage` — the wordless videos: `pool` (the level takes to cut from —
  every biome, an early level and late ones), `map`, `bpm`, `sections` (the
  track's stretches, one per seed), `hud` (design px of the HUD band —
  measured on a take frame, down to the lowest pixel of its pills and labels:
  a guess left half a score at the top of vipera's zoomed shots), and
  `short.seconds` / `long.seconds` (the play, rounded to the track's beat;
  the 3 s end card comes on top — `short.seconds: 27` makes a 30 s short;
  `beats` still works). For montages a strong pilot matters less than
  variety and action: one seed per take is enough.

## 4. Shoot, look, render

```bash
node tools/video/video.mjs <slug> --shoot --lang en        # the takes of `formats` only
node tools/video/video.mjs <slug> --format short --shoot --lang en   # the montage pool's takes
node tools/video/video.mjs <slug> --format trailer --lang en
node tools/video/video.mjs <slug>                           # every format and language
node tools/video/video.mjs <slug> --reshoot map             # one take again
node tools/video/video.mjs <slug> --format short --count 5  # five wordless montages
node tools/video/video.mjs <slug> --format long --seed 3    # a YouTube gameplay video
```

A layout change in `compose.html` is checked before it is rendered:
`node tools/video/video.mjs <slug> --format trailer,vertical --check` draws
every third frame and refuses any frame where the logotype or the character
touches a word or its plate, or where a word is wider than its own box. Never
move a picture over a word to make room. Check both languages: the French
lines are longer. Never run `--check` while a render runs (same `work/`
folder).

Check the pace of a new take: two frames 0.1 s apart, side by side, and the
scroll or the motion between them against the game's own speeds in `CONFIG`.

Look before rendering: a contact strip of a take's frames
(`dist/video/<slug>/takes/<id>-<lang>/frames/`, e.g. `ffmpeg -i 00000.jpg -i
00180.jpg … -filter_complex hstack`) shows in one image whether the level is
full, the pilot alive, the map on the right place. Then render, and **look at
the result frame by frame** at its key moments (first second, every cut, the
end card) — extract stills with `ffmpeg -ss <t> -i <mp4> -frames:v 1`. Say
plainly what was checked by eye and what was not (the sound is only checked by
its levels: `ffmpeg -i <mp4> -af volumedetect -f null -`).

A shoot is machine-bound (a headless Chrome at 60 fps): one at a time, never
beside a bench. A full set — five takes in two languages and five renders —
is about 25 minutes.

## 5. Hand over

List the files in `dist/video/<slug>/` with their duration and size, say which
platform takes which (docs/VIDEO.md), and remind what the user does by hand:
the YouTube uploads (monetisation OFF, public or unlisted, embeddable — Play
refuses a video with ads), the link pasted in Play's and itch's fields, the
square mp4 uploaded to Poki at soft release, and for CrazyGames the two
`-crazygames-` previews and the three `-crazygames-cover-` images, uploaded
in its developer portal.
