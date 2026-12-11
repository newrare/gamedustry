# Video rollout — the 20 games after vipera

vipera is the validated model (2026-12-08). Every other game gets the same
set, one game per request, so the usage stays under control:

| file (in `dist/video/<slug>/`)       | for                      |
| ------------------------------------ | ------------------------ |
| `<slug>-trailer-landscape-en.mp4`    | Play EN, itch, YouTube   |
| `<slug>-trailer-landscape-fr.mp4`    | Play FR, YouTube         |
| `<slug>-poki-square.mp4`             | Poki's hover preview     |
| `<slug>-gameplay-portrait-30s-1.mp4` | TikTok, Shorts (no word) |

No vertical trailer and no long montage for these games (not asked).

## How to launch one game

Paste, replacing the slug:

> Fais les vidéos de `<slug>` avec le skill game-video, selon video/ROLLOUT.md :
> trailer EN et FR, carré Poki, un short de 30 s. Mode économe.

What the request runs (the skill is the recipe, `video/vipera/` the
reference):

1. Read the game, write `video/<slug>/pilot.js` and `video/<slug>/video.json`
   with `"formats": { "trailer": { "langs": ["en", "fr"] }, "square": { "langs": ["en"] } }` and `"montage": { …, "short": { "seconds": 27 } }`.
1. Shoot EN: `node tools/video/video.mjs <slug> --shoot --lang en`, then the
   montage's own takes: `--format short --shoot --lang en` (`--shoot` alone
   only shoots the takes of `formats`).
1. Look at a contact strip per take, reshoot what is weak.
1. Shoot FR, then `--format trailer,square,short --check`.
1. Render: `node tools/video/video.mjs <slug> --format trailer,square,short`.
1. Look at the result at its key moments (first second, each cut, end card).

**Economy mode**: one agent (or the main session), no parallel games, strips
of 4 to 5 frames scaled down, at most two reshoots per take; a weak take is
reported rather than chased. Budget seen on the first wave: about 300–500 k
tokens per game, more for turn-based and card games.

**Machine rule**: shoots, checks and renders run one at a time, never two
games at once (the composer's `work/` folder and the CPU are shared).

## Known traps

- **Pilot anchor**: these games' Game module returns another line than
  `return { reset: reset, update: update, render: render,` — set
  `pilotAnchor` in `video.json` to their own unique return line: blight,
  bridgessa, chainring, orbinity, pawko, slipdeck, spinshock.
- **Band names**: triverse and slipdeck name no band in their manifest; the
  tool falls back to the shell's own names (what the game shows). Not a bug.
- **Phone background**: blight, echomaze, marshmelt, pawko, radiam,
  spinshock and stratideck have one scene per band; the tool takes the first.
- **Hard pilots**: bridgessa, stratideck, foldiers, grudgeon, slipdeck, pawko,
  gelatile are turn-based or card games — play legal, sensible moves at a
  watchable pace (one every 0.6 to 1.2 s), not a strong player.

## Status

| game          | status                               |
| ------------- | ------------------------------------ |
| vipera        | done (validated model)               |
| arcider       | done, validated (2026-12-09)         |
| bouncetry     | done, validated (2026-12-09)         |
| gearball      | done, validated (2026-12-09)         |
| triverse      | done, validated (2026-12-09)         |
| blight        | done, to review (2026-12-09)         |
| bridgessa     | done, to review (2026-12-10)         |
| chainring     | done, to review (2026-12-10)         |
| echomaze      | done, to review (2026-12-09)         |
| foldiers      | done, to review (2026-12-10)         |
| gelatile      | done, to review (2026-12-10)         |
| grudgeon      | done, to review (2026-12-10)         |
| holepocalypse | done, to review (2026-12-09)         |
| marshmelt     | done, to review (2026-12-09)         |
| orbinity      | done, to review (2026-12-09)         |
| parrynormal   | done, to review (2026-12-09)         |
| pawko         | done, to review (2026-12-10)         |
| radiam        | done, to review (2026-12-09)         |
| slipdeck      | done, to review (2026-12-10)         |
| spinshock     | done, to review (2026-12-09)         |
| stratideck    | done, to review (2026-12-10)         |
