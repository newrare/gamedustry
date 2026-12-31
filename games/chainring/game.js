  /* ===================================================================
     1. CONFIG
     =================================================================== */
  var CONFIG = {
    title:   "Chainring",
    /* The intro carries one sentence and nothing else — the title, the second
       line of copy and the demo caption are hidden in the SKIN, because the
       animated stage below already shows the whole mechanic. */
    tagline: "Tap to the beat, at the exact instant the <b class=\"w-ball\">ball</b> hits a <b class=\"w-ring\">light ring</b>. Don't tap the dark rings",
    gameSeconds: 30,
    storeUrl: {
      ios:     "https://newrare.app/#playables",
      android: "https://newrare.app/#playables",
      fallback:"https://newrare.app/#playables"
    },
    designWidth: 720, designHeight: 1280, bg: "#0a0a18",
    /* A phone taller than 9:16 grows the frame down to 9:21 instead of
       letterboxing it (engine.js, fitCanvas): the arena stays centred on
       Layout and the kaleidoscope reads view.h, so the room is the ground's. */
    designHeightMax: 1680,
    layout: { hudHeight: 168, ctaHeight: 120, sideMargin: 30 },
    /* The band right under the HUD is the COMBO COUNTER's (see THE COMBO
       COUNTER in section 6), so the notices go to the foot of the frame. */
    notify: { round: "bottom" },

    /* The painted scene dresses the intro and the end screen only. The ROUND
       paints its own ground — a kaleidoscope per biome (CONFIG.biomes,
       `ground`), dark and in the hues opposite the rings, so the rings and the
       ball are always the brightest, most saturated things in the frame. A
       picture under the arena could not promise that. */
    sceneArt: false,
    intro: { logo: "logo", demo: "tap", caption: "",
             // on a desk: SPACE or a click (shell.js, Demo)
             desk: [{ keys: ["space"], mouse: ["click"] }] },
    hud: { score: true, timer: true },
    /* The bed is the metronome: the track runs at a dead-steady 128 BPM (a beat
       every 0.469 s), its first kick lands 0.43 s into the file and its musical
       body is 64 beats (16 bars = 30.0 s) of the 30.77 s buffer. Music wraps on
       those 64 beats so the grid never shifts, and Beat hands the game a clock
       locked to it — every ring is launched and lands on that grid. Re-measure
       these three numbers if the track is ever re-cut or re-encoded.
       `seam` loops it on the bar (docs/MUSIC.md, The seam): two beats of
       equal-power crossfade, taken out of the 0.77 s past those 64 beats.   */
    music: { volume: 0.20, fade: 2.0, bpm: 128, beatOffset: 0.43, loopBeats: 64, seam: 0.94,
             /* The web menus' bed: the soft passage of Glacier's track (bars
                53-68), which the web build ships as `music` — see `beds`
                below. A playable has no menu and never reads it. */
             menu: { from: 99.985, length: 32.2, bpm: 125, beatOffset: 0.145, beats: 64,
                     gain: 1.1, fade: 1.8, seam: 0.96 } },
    copy: {
      start:"Play", ctaBar:"Install now", ctaEnd:"Play the full game",
      replay:"Replay the demo", scoreLabel:"Score", timeLabel:"Time",
      endScore:"Final score", gameOver:"Game Over", timeUp:"Time's up!"
    },

    /* --- lead-in ---
       The bed is a data URI that has to be decoded before its first kick is
       audible, so a round used to open on a second or so of silence — with the
       rings already closing in, on a game that is nothing but the pulse. A run
       now starts on a hold: the ball floats at the centre, nothing is launched,
       and play begins only once the music is really running (`Beat.locked()`),
       plus `leadInBeats` of audible pulse so the tempo is set before the first
       ring. The clock is held at full during the hold, so every run still gets
       its whole `gameSeconds`. `leadInMax` is the bail-out for a track that is
       muted, missing or refused by the WebView's decoder.                     */
    leadInBeats: 4,        // beats of music alone before the first launch (1 bar)
    leadInMax: 2.5,        // seconds: stop waiting for the bed and start anyway

    /* --- game tunables --- */
    ballR: 26,
    gravity: 1250,         // px/s^2 the solved flights fall under

    /* --- the bowl ---
       A ring is a circle around the arena centre, so the further out the ball
       is the wider the ring that reaches it: pinned in a corner of the play
       band the ring was wider than the frame and the landing read as two corner
       arcs instead of a ring meeting the ball. So the ball lives inside a bowl
       — the widest disc centred on the arena whose rim still leaves a ring
       inside the frame with `arenaMargin` to spare. Every ring closes onto that
       rim and nowhere else, which is what makes them all readable, keeps the
       ball off the edges of the screen, and lets the rings be the thing the
       ball bounces on.                                                        */
    arenaMargin: 34,       // px kept between the rim and the frame edge
    // Rings spawn well outside the frame and shrink onto the rim, so the run-up
    // has to start beyond the corners of the view.
    spawnR: 860,

    /* --- rhythm: the ball bounces on the rings ---
       There is no invisible wall. Every bounce happens on a ring, and every
       ring lands on a beat — so the ball's flight is not simulated, it is
       solved: leaving the rim at P on one beat and aiming at Q on the rim
       `beats` later (T seconds), exactly one parabola connects the two under
       gravity, v = (Q - P - g T^2 / 2) / T. The ball is then placed along that
       parabola from the musical clock itself, so it arrives at Q at the very
       instant the ring for that beat closes onto the rim. The chain of bounces
       is planned a full ring flight ahead, and each planned bounce launches the
       ring that will make it happen.
       Empty beats are not sprinkled in any more: they are the beats a two- or
       three-beat flight passes over, which is why they are readable — the arc
       of the ball says when the next ring lands. Long flights therefore *are*
       the difficulty, and they get likelier as the round runs out.
       `speedMin/Max` is the band a solved flight has to fall in, at both ends
       of the arc: it is what rejects a limp dribble along the rim and a shot
       too fast to read.                                                       */
    travelBeats: 6,        // beats a ring spends closing in, at the start...
    travelBeatsEnd: 4,     // ...and by the last second of the round
    steadyFor: 3,          // seconds of unbroken one-beat pulse first, to set the tempo
    breakAfter: 3,         // bounces up top before the ball is forced back down
    gapChance: 0.08,       // weight of a flight longer than one beat, after that...
    gapChanceEnd: 0.60,    // ...and at the end of the round
    speedMin: 340,         // px/s: slowest launch a flight may be solved with
    /* The ceiling is what decides whether the ball can climb at all: reaching
       the top of the bowl from its floor costs sqrt(2 g h) ~= 1225 px/s, so a
       lower cap quietly pinned the ball to the bottom and every bounce came out
       of the same corner of the arena. */
    speedMax: 1300,        // px/s: fastest a flight may be launched or arrive
    chainEvery: 5,         // combo interval that fires a chain-reaction payoff
    finale: 10,            // the last rings of a round, counted down in the bowl (see THE FINALE)

    /* --- the five biomes (web target) ---
       A lerp only ever makes the same chart denser. Each six-level stretch of
       the climb is therefore a WORLD with its own look — how a ring and the
       ball are drawn, and the palette they are drawn in — and the RULE that
       arrives with it, one new kind of ring per biome:
         rewind  tapped, it shoves every ring behind it back out, and they rush
                 in again to land on their beat all the same
         sticky  the ball holds on and rides the rim for `stickBeats`, then the
                 ring bursts: a tap when the ball lands, another when it leaves
         dark    must NOT be tapped: the ball bounces off it alone, which is
                 a PERFECT step of the combo, and a tap on it breaks the chain
         gap     a MIXED ring, three dark parts between three bright ones,
                 standing still: it sweeps in on a beat the ball flies over,
                 and the ball bounces off it wherever it meets it — it never
                 goes through. On a bright part the bounce is tapped, on a
                 dark part it is left alone, both a PERFECT, and the ring
                 breaks. A ball landing on a seam (or near one, `gapEdge`) is
                 paid either way: the read must never be a coin toss
         phantom (ECLIPSE, from its fourth level) barely there as it closes
                 in, it shows its true face `fateLead` beats before the ball:
                 a plain ring to tap, or a dark one to leave alone
         fragile (GLACIER, from its fourth level) cracked: `fragileLead` beats
                 before the ball it either shatters — it was dealt in
                 mid-flight, the ball flies through where it stood, no tap —
                 or holds, and is tapped like any ring. Its fate is drawn
                 before the ball's flight is planned (addSeg)
       The rules are taught in that order — first a ring that only lies to the
       eye, then one that adds a tap, then one that takes a tap away, then one
       that takes it away only sometimes — each biome's second rule joining on
       its fourth level (`teach`, the step each rule arrives on), and NOVA
       brings them back two, then four, then six at a time (applyLevel). A
       playable and a free round wear NEON with no rule at all, which is the
       game as it always was.
       `ring` is what a ring IS there (DESIGN, below), `look` how the ball is
       drawn; `rings` / `balls` are the palettes (`balls` climbs with the combo).

       `ground` is the biome's KALEIDOSCOPE, drawn by the game (buildGround):
       one MOTIF scattered over a slice of the disc and mirrored `fold` times
       around the arena's centre, turning slowly (`spin`, rad/s) and breathing
       on the beat (`glow`). Its colours are the OPPOSITE of the rings' in hue
       and far under them in value — purple under Neon's cyan, navy under
       Amber's gold, gold under Eclipse's ice blue, crimson under Glacier's
       cyan, emerald under Nova's pinks: five hues spread round the wheel, so
       no two biomes read as one. The ground is felt and never read.         */
    biomes: [
      { name: "Neon",    look: "neon", ring: "tube",    rules: ["rewind"],
        rings: ["#00e5ff", "#ff2d95", "#c86bff", "#39ff14", "#ffe600", "#ff6b35", "#18dcff"],
        balls: ["#00e5ff", "#39ff14", "#ffe600", "#ff9f1c", "#ff2d95", "#c86bff", "#ff1744"],
        ground: { style: "tunnel", motif: "shards",    fold: 8,  spin: 0.025,  base: ["#24103e", "#0c0518"], ink: ["#4a2280", "#3a1a6e", "#5a1f80", "#2e1a6a"], glow: "#9a4cff" } },
      { name: "Amber",   look: "amber", ring: "sprocket",   rules: ["sticky"],
        rings: ["#ffb627", "#ff8c42", "#ffd166", "#f9844a", "#ffc43d", "#ff9f1c"],
        balls: ["#ffd166", "#ffb627", "#ff9f1c", "#ff7b00", "#ff5400", "#e85d04", "#ff006e"],
        ground: { style: "hive", motif: "cells",     fold: 6,  spin: -0.02,  base: ["#0a1e46", "#030a1c"], ink: ["#16357a", "#112a66", "#1d4290", "#0d2456"], glow: "#2f6bff" } },
      { name: "Eclipse", look: "eclipse", ring: "chain", rules: ["dark", "phantom"], teach: [0, 3],
        rings: ["#8fa8ff", "#b388ff", "#7fd1ff", "#c77dff", "#9aa5ff"],
        balls: ["#e9edff", "#c7d2fe", "#b8c0ff", "#cdb4ff", "#e0aaff", "#ff9ecf", "#ff6b9a"],
        ground: { style: "spiral", motif: "crescents", fold: 10, spin: 0.015,  base: ["#2e2008", "#120c02"], ink: ["#5e4410", "#4a360c", "#705214", "#3e2c0a"], glow: "#e0a020" } },
      { name: "Glacier", look: "glacier", ring: "crown", rules: ["gap", "fragile"], teach: [0, 3],
        rings: ["#22d3ee", "#5eead4", "#38bdf8", "#67e8f9", "#818cf8", "#2dd4bf"],
        balls: ["#e0f7ff", "#a5f3fc", "#67e8f9", "#5eead4", "#93c5fd", "#a78bfa", "#f0abfc"],
        ground: { style: "frost", motif: "crystals",  fold: 6,  spin: -0.018, base: ["#3a0a10", "#140306"], ink: ["#6a1420", "#561018", "#7a1c28", "#480c1a"], glow: "#ff3048" } },
      { name: "Nova",    look: "nova", ring: "ribbon",    rules: ["rewind", "sticky", "dark", "gap", "phantom", "fragile"], teach: [0, 0, 2, 2, 4, 4],
        rings: ["#ff2d95", "#ff6b35", "#ffe600", "#c86bff", "#ff4d6d", "#ffa62b"],
        balls: ["#ffe600", "#ffb703", "#ff6b35", "#ff2d95", "#c86bff", "#7b2cff", "#ffffff"],
        ground: { style: "warp", motif: "petals",    fold: 12, spin: 0.03,   base: ["#06301e", "#01120a"], ink: ["#0d5236", "#0b4430", "#13633f", "#08382a"], glow: "#14c97a" } }
    ],
    /* --- one bed per biome (web target) ---
       Each biome rides its own track — `track` is its key in ASSETS.sounds,
       which the web build fills from `web.music` in the manifest (the plain
       `music` key is Glacier's there, so the menu bed is decoded with the
       rest; the four others are decoded only when a round asks for them).
       A playable ships none of them and keeps the original 128 BPM bed.

       `bpm` and `beatOffset` (the first kick, in seconds into the file) are
       MEASURED on the shipping cut by template-matching the kick at every
       beat: a track whose grid moved under it is useless to a game written on
       the beat. Eclipse and Glacier each jumped ~150 ms across a breakdown
       (an artefact of the generator) and their masters are re-timed — 0.16 s
       taken out of the quiet passage — which puts every kick of all five
       within 25 ms of its grid, under a quarter of the PERFECT window.

       `stages` are the first five levels of the biome, each a STRETCH of the
       track — `[first bar, bars]`, bars counted from `beatOffset`, chosen on
       the track's own phrase seams and long enough that a round rarely wraps
       — and the sixth level plays the WHOLE track: its round lasts the song
       (`end` is where the music stops), the third star no longer cuts it
       short (`levelMaxed`) and its objective is scaled to its length
       (`levelGoal`). Every one of them loops on the bar: `bedFor` gives its
       section a `seam` of two of that track's beats, so the crossfade into
       the stretch's first kick is the bars that lead up to it (docs/MUSIC.md,
       The seam) — each bed at its own tempo.                               */
    beds: [
      { track: "musicNeon",    bpm: 125.06, beatOffset: 0.152, end: 174.8,
        stages: [[2, 16], [10, 16], [26, 20], [51, 20], [72, 20]] },
      { track: "musicAmber",   bpm: 105,    beatOffset: 0.100, end: 118.97,
        stages: [[2, 18], [9, 18], [17, 18], [25, 18], [35, 18]] },
      { track: "musicEclipse", bpm: 125,    beatOffset: 0.145, end: 184.2,
        stages: [[1, 23], [25, 24], [33, 23], [65, 24], [73, 23]] },
      { track: "music",        bpm: 125,    beatOffset: 0.145, end: 174.9,
        stages: [[1, 28], [17, 28], [33, 28], [41, 28], [65, 28]] },
      { track: "musicNova",    bpm: 144,    beatOffset: 0.070, end: 178.4,
        stages: [[1, 36], [25, 36], [41, 36], [59, 36], [69, 36]] }
    ],
    stageFade: 1.0,          // seconds of track kept past a stage's stretch (room for its seam), and the fade out of the bed it replaces

    /* The level each biome opens on — the LEVEL NUMBER, not the map's `d`: the
       two roads out of a fork have to be the same world, and
       `web.levels.bands.from` in the manifest carries the very same list. */
    biomeFrom: [1, 7, 13, 19, 25],
    /* The chart is written in PHRASES. A SPECIAL ring is every kind but the
       plain and the dark one, and specials come in a SERIES of one kind —
       one to `seriesLen` of the same ring back to back, a pattern the player
       reads once and then plays — followed by a CALM of simple rings (plain,
       or dark at `ruleRate`) before the next series, which is another kind
       wherever the level has several. Two different specials never follow
       each other. The calm is sized off the series it follows, so that about
       `ruleRate` of the rings are special: the same share rises from the
       first level of a biome to its last. `seriesMax` caps a kind whose
       series would not read: two sticky rides are already four beats on the
       rim, and a mixed ring is always alone. */
    ruleRate: [0.50, 0.60],  // share of special rings (and of dark ones in a calm), first..last level of a biome
    seriesLen: [1, 3],       // rings of one special kind in a row
    seriesMax: { sticky: 2, gap: 1 },
    stickBeats: 2,           // beats the ball rides a sticky ring before it bursts
    stickRide: 0.7,          // radians it slides along the rim meanwhile
    rewindPush: 150,         // px a rewind tap shoves the rings behind it back out
    gapDark: 0.6,            // share of gap rings that meet the ball on a dark part
    gapWidth: 0.52,          // half-width of a dark part, in radians: a sixth of the ring, as wide as a bright one
    gapSlide: 0.8,           // how far off a part's middle the ball may meet it, as a share of its half-width
    gapEdge: 14,             // px past the ball's own edge within which a seam pays a tap and no tap alike
    gapClear: 60,            // px a gap ring keeps from every other ring on screen, all its life
    gapLead: 0.5,            // beats a gap ring enters ahead of any ring landing after it
    fateLead: 1,             // beats before the ball a phantom ring shows its face
    fragileLead: 2,          // beats before the ball a fragile ring breaks or holds: early enough to hold the tap back
    phantomDark: 0.5,        // share of phantom rings that turn out dark
    fragileBreak: 0.5,       // share of fragile rings that break

    /* --- the endless run (web target, `CONFIG.endlessRun`) ---
       Every kind of ring the game has, on the track and in the look of ONE
       biome drawn at random at launch, no clock, over at the first miss (see
       THE ENDLESS RUN in section 6). The run opens at the difficulty of the
       middle of the climb (`from`, the level curve's own 0..1, about level
       15) and tightens toward the END of level 30 — the manifest's last
       `travelBeatsEnd` and `gapChanceEnd` — over `ramp` seconds, then keeps
       creeping a little further each minute so that a run always ends: the
       flight shortens by `travelCreep` beats down to `travelFloor`, the share
       of long flights grows by `gapCreep` up to `gapCap`, and the share of
       special rings by `rateCreep` up to `rateCap`. `seconds` is the clock the
       motor is given instead of none: a day, so it never runs out and
       Round.elapsed() still counts the run's own time.                    */
    endless: { from: 0.5, ramp: 120, seconds: 86400,
               travelCreep: 0.25, travelFloor: 2,
               gapCreep: 0.1, gapCap: 1,
               rateCreep: 0.04, rateCap: 0.8 }
  };

  /* ===================================================================
     2. ASSETS
     =================================================================== */
  var ASSETS = {
    images: {
      logo: "data:image/jpeg;base64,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"
    },
    sounds: {
      // The background bed, looped and crossfaded by Music (see CONFIG.music).
      // It is also the metronome the whole game is written on, so re-measure
      // CONFIG.music.bpm / beatOffset / loopBeats if this track is ever re-cut:
      //   ffmpeg -i assets/audio/music/chainring.mp3 -ac 1 -ar 44100 -b:a 64k music.mp3
      music: "data:audio/mpeg;base64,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",
      // No sfx clip here: every key the game plays is a role of the house kit,
      // mapped by `sfx` in manifest.json and injected by the builder.
    }
  };

  /* ===================================================================
     6. GAME — CHAINRING
     Rings close in on a bouncing ball; tap on contact — and contact is always
     on a beat of the bed, because every ring is launched on the musical grid
     Beat hands out and interpolated so it lands on its beat. Everything here is
     mechanic-specific: the shell, HUD, overlay, juice and end screen above
     are the shared motor.
     =================================================================== */
  var Game = (function () {
    /* The biome being played (CONFIG.biomes), fixed by applyLevel before
       reset() and read everywhere: BIO.rings is the ring palette, BIO.balls the
       colour the ball glows at as the combo climbs, BIO.ring what a ring is
       there and BIO.look how the ball is drawn.
       RULES are the kinds of ring this level deals, RATE the share of rings
       that are special (and of the calm's rings that are dark), see
       `ruleRate`. */
    var BIO = CONFIG.biomes[0], RULES = [], RATE = 0;
    /* The bed of the level (CONFIG.beds), web target only: SEC is the section
       reset() arms, FULL says it is the whole track. A playable ships none of
       the beds (BEDS false) and keeps its own track and its own grid. */
    var BEDS = !!ASSETS.sounds.musicNeon, SEC = null, FULL = false;
    /* THE ENDLESS RUN's curve, or null on a level, a free round and the
       playable. Written by applyLevel(null) when the shell says
       `CONFIG.endlessRun`; every other branch of the file asks `END`, never the
       flag again, so a round is one thing from its draw to its end. */
    var END = null;
    function isEndless() { return CONFIG.endlessRun === true; }
    // The rings a tap must leave alone: the dark ring (a phantom that turned
    // out dark is one), a fragile ring that broke, and a gap ring that meets
    // the ball on one of its dark parts — not on a seam, which takes both.
    function noTap(ring) {
      return ring.kind === "dark" || (ring.kind === "fragile" && ring.broke)
          || (ring.kind === "gap" && ring.judge === "free");
    }
    /* The kinds a PLAYER is told about the first time they meet one — once
       ever, not once a round (Notify.learn, kept under `guide:chainring`): the
       key is the id of its page in the guide, which the notice's line in the
       "!" log opens. The rule itself is that page's, never a line in the round.
       Only the special rings are named: each changes what a tap does. A full
       track reads off the clock and needs no notice. */
    var NAMED_KINDS = { rewind: 1, sticky: 1, dark: 1, gap: 1, phantom: 1, fragile: 1 };
    // Timing grades, tightest window first: higher tier = more points + juice.
    // `win` is how far off the beat the tap may be, **in beats** — a ring lands
    // on the beat, so the grade is pure rhythm accuracy and the widest window
    // (0.46) covers all but the last sliver before the next landing.
    // `pop` is the extra class the timing callout wears (palettes in the SKIN).
    // `rate` pitches the "hit" sample: the tighter the tap, the brighter the
    // plink — the combo then pushes it further up (see popRing).
    var TIERS = [
      { name:"Perfect", win:0.19, mult:3,   color:"#ffd43b", parts:14, flash:0.60, shake:13, rate:1.30, fxTier:3, pop:"pop-p3" },
      { name:"Good",    win:0.28, mult:2,   color:"#69db7c", parts:10, flash:0.38, shake:9,  rate:1.12, fxTier:2, pop:"pop-p2" },
      { name:"OK",      win:0.37, mult:1.5, color:"#4dabf7", parts:8,  flash:0.24, shake:6,  rate:0.98, fxTier:1, pop:"pop-p1" },
      { name:"Close",   win:0.46, mult:1,   color:"#ffa94d", parts:6,  flash:0.14, shake:4,  rate:0.86, fxTier:0, pop:"pop-p0" }
    ];
    var MAXWIN = TIERS[TIERS.length - 1].win;
    // Shortest hop the solver may pick, as an angle along the rim (~330 px of
    // chord in a 600 px bowl). Below it the ball skims the rim instead of
    // crossing the arena, and the bounce stops reading as a bounce.
    var MINARC = 1.2;

    /* =====================================================================
       THE QUALITY GOVERNOR — a rhythm game holds its frame rate or it is not
       one. A late frame is a ring that jumps, a tap answered late and a hit
       heard late, and what a phone runs out of first is FILL: the canvas is
       a tall frame at up to two device pixels per design pixel, and the
       ground alone covers it more than once.

       Three levels, and the frame is drawn the same way at each — only how
       much of it:

         Q 2   everything, on a canvas capped at 1.5 device px per design px
               (thick strokes over a soft ground read the same as at 2, for
               44% fewer pixels)
         Q 1   canvas at 1.25, the kaleidoscope at three quarters of its
               resolution, a lighter fire, fewer sparks, no flash on a hit
         Q 0   canvas at 1, the ground one blit and little else, a small fire

       The frame intervals are averaged over a second and a half, round
       after round; a window that averages under ~50 fps, or drops one frame
       in eight, steps DOWN one level, and it never steps back up in a
       session (a level that oscillates is a hitch of its own). What costs a
       hitch to change — the canvas, and the ground's discs, which are
       rebuilt at their new resolution — changes only while the round is
       HELD (the lead-in, when nothing is to be tapped) or on the next
       reset(); the rest applies at once. The level is kept for a day
       (Store), so a slow phone starts where it ended and a phone that was
       only hot gets its picture back tomorrow.

       A STEADY 30 IS NOT NECESSARILY A SLOW PHONE. A battery saver caps the
       frame rate, and a capped phone would be taken to the floor for
       nothing — no level buys back a frame the system withholds. So a
       device that has never shown a fast frame is PROBED instead: one step
       down during the lead-in, and the next window says whether it bought
       anything. If the rate did not move it was a cap: the level goes back
       up, nothing is kept, and the governor leaves this session alone.

       On a desk (no touch) the top level keeps the motor's own ceiling of
       2: a desktop has fill to spare and a sharp picture to show for it.

       A load driven by a tool (`?first=0`, `?force=1`: benches, shooters)
       is never governed — a headless Chrome is slow for reasons a picture
       must not pay for — and `?q=0|1|2` pins a level, for a look at each on
       a device. `?perf=1` prints the level beside the canvas size.
       ===================================================================== */
    var TOUCH = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
    var Q = 2, QCAP = [1, 1.25, TOUCH ? 1.5 : 2], QPIN = false;
    var Qg = 2;                           // the level the canvas and the ground stand at (govFit)
    var gov = { last: 0, acc: 0, n: 0, slow: 0, warm: 0, fast: 0, probe: null };
    (function () {
      var q = "", m;
      try { q = location.search + location.hash; } catch (e) {}
      if ((m = /[?&#]q=([012])\b/.exec(q))) { Q = +m[1]; QPIN = true; }
      else if (/[?&#](first=0|force=1)\b/.test(q)) QPIN = true;
      else {
        var kept = Store.get("q:chainring", null);
        if (kept && kept.q >= 0 && kept.q < 2 && Date.now() - kept.at < 864e5) Q = kept.q | 0;
      }
      Qg = Q;
      CONFIG.pixelRatioMax = QCAP[Q];       // read by the motor's first fit
      window.__perfNote = "q" + Q;
    })();
    // The canvas and the ground at this level — a resize and a rebuild, so only where a hitch is free.
    function govFit() {
      Qg = Q;
      if (CONFIG.pixelRatioMax === QCAP[Q]) return;
      CONFIG.pixelRatioMax = QCAP[Q];
      fitCanvas();
    }
    function govStep(q, keep) {
      Q = q;
      gov.warm = 0;
      if (keep) Store.set("q:chainring", { q: Q, at: Date.now() });
      window.__perfNote = "q" + Q;
      if (held) govFit();
    }
    function govFrame() {
      var n = performance.now(), d = n - gov.last;
      gov.last = n;
      if (QPIN || over || d <= 0 || d > 250) return;      // pinned, the outro, a first frame or a pause
      if (d < 25) gov.fast++;                             // this device can show a fast frame: no cap on it
      if (gov.warm < 30) { gov.warm++; return; }          // a round's first frames build its caches
      gov.acc += d; gov.n++;
      if (d > 27) gov.slow++;                             // a frame missed at 60 Hz is 33 ms, give or take
      if (gov.acc < 1500) return;
      var avg = gov.acc / gov.n, bad = avg > 20 || gov.slow > gov.n * 0.125;
      gov.acc = 0; gov.n = 0; gov.slow = 0;
      if (gov.probe) {                                    // a step taken on trust: did it buy anything?
        var was = gov.probe;
        gov.probe = null;
        if (avg > was.avg * 0.85) { QPIN = true; govStep(was.from, false); return; }   // a cap, not a cost
        Store.set("q:chainring", { q: Q, at: Date.now() });
      }
      if (!bad || Q === 0) return;
      if (gov.fast < 5) {                                 // never a fast frame: capped, or that slow?
        if (!held) return;                                // only asked where the answer is free
        gov.probe = { from: Q, avg: avg };
        govStep(Q - 1, false);
        return;
      }
      govStep(Q - 1, true);
    }
    // A burst of sparks, thinned out under full quality.
    function sparks(x, y, o) {
      if (Q < 2) o.count = Math.max(2, Math.round(o.count * (Q ? 0.7 : 0.45)));
      Fx.burst(x, y, o);
    }

    var C, arenaR, ball, segs, rings, trail, colorIdx;
    var leaving, over;                    // the last flight is dealt (no ring at its end); the round has ended
    var finale, finalHits, steady;        // the last rings: { from, left, n, pop }, the beats they land on; the plain pulse leading into them
    var kalKey = "", glowCv = null;       // the ground's cache key and beat glow
    var shockwaves, rays, ballPop, hitFx, tAnim;
    var held, heldT, startAt, readyPop;   // the lead-in hold, see CONFIG
    var lastA, prevA, lastBeats;          // the last two bounces, for variety
    var lastStyle, sinceLow;              // bounce shape, and time since the last fall
    var score, combo, bestCombo, stats;
    var maxScore, idealCombo;   // running "perfect play" reference for the stars
    var lastKind, prevKind;     // the last two landing rings' kinds
    var lastFree;               // the ring last left alone (letAlone), while a late tap can still spoil it
    var lastMiss;               // the beat of the ring last counted missed (missRing), for a tap that was in time
    var gapAfter, gapBorn;      // the last gap ring's beat and birth: no ring landing later is born earlier
    var phrase, calm, lastSeries; // the series being dealt, the simple rings owed after it, its kind (seriesLen)
    var fragN, fragBroke;         // fragile rings dealt this round, and how many of them break
    var passed;                   // the endless run's HUD figure: rings played right so far

    function ballColor() { return BIO.balls[Math.min(combo, BIO.balls.length - 1)]; }
    function period() { return Beat.period() || 0.5; }
    function ballDist() {
      return Math.sqrt((ball.x - C.x) * (ball.x - C.x) + (ball.y - C.y) * (ball.y - C.y));
    }

    function reset() {
      govFit();                            // the canvas at the governor's level, before the round is laid on it
      gov.warm = 0; gov.acc = 0; gov.n = 0; gov.slow = 0; gov.probe = null;
      onResize();                          // C and the bowl, before anything reads them
      // The round opens held: the ball floats at the centre until the bed is
      // audible (see CONFIG --- lead-in ---), then release() launches the chain.
      held = true; heldT = 0; startAt = null; readyPop = false;
      coachHits = 0;
      ball = { x: C.x, y: C.y - 90, vx: 0, vy: 0 };
      segs = []; rings = []; trail = []; colorIdx = 0; leaving = false; over = false; finale = null; finalHits = []; steady = false;
      lastA = null; prevA = null; lastBeats = 0; lastStyle = null; sinceLow = 0;
      shockwaves = []; rays = []; ballPop = 0; hitFx = 0; tAnim = 0;
      score = 0; combo = 0; bestCombo = 0;
      maxScore = 0; idealCombo = 0;
      lastKind = ""; prevKind = ""; lastFree = null; lastMiss = -1e9; gapAfter = -1e9; gapBorn = -1e9;
      phrase = null; calm = 0; lastSeries = ""; fragN = 0; fragBroke = 0;
      stats = { perfect: 0, good: 0, ok: 0, close: 0, miss: 0 };
      HUD.setScoreNow(0);
      HUD.setLeft("x0", "Max combo");
      /* The endless run has no clock to read, so the slot where it sits counts
         the rings played right instead. The motor writes the clock through
         HUD.setTime on every tick, and `hud.timer` is what silences it: written
         on every start, so the next level or playable finds it back on. */
      CONFIG.hud.timer = !END;
      passed = 0;
      if (END) HUD.setRight("0", "Rings");
      counterReset();
      // The level's bed, started by the motor when the entrance lands.
      if (SEC) Music.arm(SEC);
    }

    function onResize() {
      C = { x: Layout.cx, y: Layout.cy };
      // The bowl: the widest disc centred on the arena whose rim still leaves a
      // ring inside the frame, and never wider than the band gameplay owns.
      arenaR = Math.min(view.w / 2, Layout.h / 2) - CONFIG.arenaMargin;
      /* WHERE A RING IS BORN: past the farthest corner of the frame, so every
         ring arrives from off the screen. `spawnR` (860) was that on a 9:16
         frame; a tall phone grows the frame (CONFIG.designHeightMax) and its
         corners moved out to ~940, where a ring born at 860 popped in at the
         top and the bottom of the screen and piled on the one before it. The
         run-up is lengthened rather than sped up: a ring keeps the speed it
         had (spawnR to the rim in travelBeats) and simply starts earlier —
         `reach` is how much longer its trip is, and the plan looks that much
         further ahead. At 9:16 both are what they were. */
      var far = 0, xs = [0, view.w], ys = [0, view.h];
      for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++)
        far = Math.max(far, Math.sqrt((xs[i] - C.x) * (xs[i] - C.x) + (ys[j] - C.y) * (ys[j] - C.y)));
      edgeFar = far;
      spawnR = Math.max(CONFIG.spawnR, far + RING_PAD);
      reach = (spawnR - arenaR) / (CONFIG.spawnR - arenaR);
      edgeR = Math.max(C.y, view.h - C.y, C.x, view.w - C.x) + RING_PAD;
    }
    // what a ring's stroke and glow reach past its radius, so it is born unseen
    var RING_PAD = 40;
    var spawnR = 860, reach = 1, edgeR = 750, edgeFar = 900;   // edgeFar: the farthest corner of the frame from the centre

    /* Difficulty. The rings always land on the beat — what ramps is the flight,
       which shortens from travelBeats to travelBeatsEnd, so the same rhythm
       arrives with less and less run-up to read.                              */
    function travelBeats() {
      if (END) return END.tb;              // the endless run's own curve (endCurve)
      var k = clamp(Round.elapsed() / Math.max(1, CONFIG.gameSeconds), 0, 1);
      return CONFIG.travelBeats + (CONFIG.travelBeatsEnd - CONFIG.travelBeats) * k;
    }

    /* =====================================================================
       Ballistics — the ball's flight is solved, not simulated.
       ===================================================================== */

    // The one parabola that leaves P and reaches Q exactly T seconds later.
    function solve(px, py, qx, qy, T) {
      return { vx: (qx - px) / T,
               vy: (qy - py - 0.5 * CONFIG.gravity * T * T) / T };
    }
    // Does that parabola stay inside the bowl for the whole flight? Sampled:
    // an arc that bulged through the rim would bounce off nothing.
    function fits(px, py, v, T, lim) {
      for (var i = 1; i < 16; i++) {
        var u = T * i / 16;
        var x = px + v.vx * u - C.x;
        var y = py + v.vy * u + 0.5 * CONFIG.gravity * u * u - C.y;
        if (x * x + y * y > lim * lim) return false;
      }
      return true;
    }

    /* Bounce archetypes. Drawing the landing spot at random spread the ball
       around the rim but every *arc* still came out the same shape: a wide
       sweep at mid height, over and over. So each bounce is cast as one of a
       handful of shapes instead, biased against repeating the last one — and
       whenever the ball has stayed up in the top half for too long the next
       bounce is forced to be a fall. That fall is the break in the pattern:
       the ball drops back to the floor of the bowl and a new cycle starts.
         at     where on the rim it wants to land (bottom / flank / top / any)
         arc    how wide a spread around that it will accept, in radians
         rise   how high above its start the arc wants to climb, in px
         force  how hard it wants to be hit, 0 = speedMin .. 1 = speedMax
         span   nudge on how many beats the flight is allowed to take         */
    var STYLES = [
      { at:"bottom", arc:0.9, rise: 40,  force:0.15, span:0.6, weight:1.0 },  // straight back down
      { at:"bottom", arc:1.7, rise:210,  force:0.35, span:1.0, weight:1.0 },  // sweep along the floor
      { at:"flank",  arc:1.4, rise:180,  force:0.50, span:1.2, weight:1.2 },  // out to a side
      { at:"top",    arc:1.1, rise:420,  force:0.85, span:1.5, weight:0.9 },  // climb to the ceiling
      { at:"any",    arc:2.4, rise:340,  force:0.70, span:1.7, weight:0.8 }   // high lob, anywhere
    ];
    function styleAngle(s) {
      if (s.at === "bottom") return Math.PI * 0.5;                 // +y is down
      if (s.at === "top")    return -Math.PI * 0.5;
      if (s.at === "flank")  return Rand.chance(0.5) ? 0 : Math.PI;
      return Rand.range(-Math.PI, Math.PI);
    }
    function pickStyle(overdue) {
      // Overdue for a break: come back down whatever else was in the running.
      if (overdue) return STYLES[Rand.chance(0.6) ? 0 : 1];
      var w = [], tot = 0, i;
      for (i = 0; i < STYLES.length; i++) {
        w[i] = STYLES[i].weight * (STYLES[i] === lastStyle ? 0.25 : 1);
        tot += w[i];
      }
      var p = Rand.range(0, tot);
      for (i = 0; i < STYLES.length; i++) { p -= w[i]; if (p <= 0) return STYLES[i]; }
      return STYLES[0];
    }

    // Shortest angle between two directions, in radians.
    function angDist(a, b) {
      var d = Math.abs(a - b) % (Math.PI * 2);
      return d > Math.PI ? Math.PI * 2 - d : d;
    }
    // 0 right on top of `ref`, 1 a good way away from it. Everything is far
    // from a landing that has not happened yet.
    function awayFrom(a, ref) {
      return ref === null ? 1 : clamp(angDist(a, ref) / 1.5, 0, 1);
    }

    /* Plan one bounce: from where the ball leaves the rim, choose how many beats
       it flies and where on the rim it comes back down.

       Every candidate here is an exact solution, so the choice is never about
       whether the ball can make it — it is only about which arc reads best, and
       "best" is deliberately different on every bounce. Picking the single
       highest-scoring arc gave the ball one habit and it kept it: the widest
       arc is the one across the middle, so it settled into a left-right
       metronome. So each call now draws its own character — how hard this
       bounce is hit and roughly where it is aimed — weights every candidate
       against that, pushes back on anything landing near the last two spots or
       repeating the last flight length, and then picks at *random* among what
       is left. Short snaps, high lobs and long crossings all stay on the table. */
    function planFlight(px, py, inward, gapWant, b0) {
      var lim = arenaR - CONFIG.ballR, per = period();
      var prog = clamp(Round.elapsed() / Math.max(1, CONFIG.gameSeconds), 0, 1);
      // A flight longer than one beat is what leaves the beats it passes over
      // empty — that, and nothing else, is where the reading difficulty lives,
      // so long flights are worth more and more as the round runs out. The
      // opening is an unbroken pulse whatever else happens: the player needs a
      // metronome before they can be asked to read a gap in it.
      var wLong = steady ? 0 : Round.elapsed() < CONFIG.steadyFor ? 0.02
                : END ? END.gap
                : CONFIG.gapChance + (CONFIG.gapChanceEnd - CONFIG.gapChance) * prog;
      // What shape this bounce wants to be, and how hard it wants to be hit.
      // Once the ball is overdue for a fall the shape is not a preference any
      // more: anything that does not come back down is all but ruled out below.
      var overdue = sinceLow >= CONFIG.breakAfter;
      var st = pickStyle(overdue);
      var spanW = [0, 1, wLong * 1.6 * st.span, wLong * 0.5 * st.span];
      var wantA = styleAngle(st) + Rand.range(-0.35, 0.35);
      var wantRise = st.rise * Rand.range(0.7, 1.3);
      var wantSpeed = CONFIG.speedMin + (CONFIG.speedMax - CONFIG.speedMin)
                    * clamp(st.force + Rand.range(-0.15, 0.15), 0, 1);
      var a0 = Math.atan2(py - C.y, px - C.x);
      // `sum` is what keeps `spanW` honest: a two-beat flight can reach far more
      // of the rim than a one-beat snap, so without normalising per length the
      // sheer number of long candidates would decide the tempo on its own.
      var cands = [], sum = [0, 0, 0, 0], loose = null, looseW = -1;
      for (var beats = 1; beats <= 3; beats++) {
        var T = beats * per;
        for (var i = 1; i < 28; i++) {
          var off = Math.PI * 2 * i / 28;
          if (off < MINARC || off > Math.PI * 2 - MINARC) continue;   // no skim
          var a1 = a0 + off;
          var qx = C.x + Math.cos(a1) * lim, qy = C.y + Math.sin(a1) * lim;
          var v = solve(px, py, qx, qy, T);
          // Off a gap ring the ball has to come away from it, inwards.
          if (inward && v.vx * (px - C.x) + v.vy * (py - C.y) >= 0) continue;
          if (!fits(px, py, v, T, lim)) continue;
          var launch = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
          var vy1 = v.vy + CONFIG.gravity * T;
          var land = Math.sqrt(v.vx * v.vx + vy1 * vy1);
          /* How far the arc climbs above the point it left. This is what tells
             a flat skim from a lob, and leaving it unweighted was what made
             every bounce come out the same shape.                            */
          var ua = clamp(-v.vy / CONFIG.gravity, 0, T);         // time of the apex
          var rise = -(v.vy * ua + 0.5 * CONFIG.gravity * ua * ua);
          var w = 260 / (260 + Math.abs(land - wantSpeed));     // the force drawn
          w *= st.arc / (st.arc + angDist(a1, wantA));          // where it lands
          w *= 200 / (200 + Math.abs(rise - wantRise));         // how high it goes
          w *= 0.12 + 0.88 * awayFrom(a1, lastA);               // not there again
          w *= 0.45 + 0.55 * awayFrom(a1, prevA);
          if (beats === lastBeats) w *= 0.6;                    // nor that length
          if (overdue && qy < C.y + lim * 0.34) w *= 0.02;       // the break is due
          var cand = { v: v, x1: qx, y1: qy, a1: a1, beats: beats, T: T, w: w };
          if (launch < CONFIG.speedMin || launch > CONFIG.speedMax || land > CONFIG.speedMax) {
            if (w > looseW) { looseW = w; loose = cand; }       // exact, just harsh
            continue;
          }
          cands.push(cand); sum[beats] += w;
        }
      }
      /* A gap ring wanted: only a flight long enough to pass over a beat, on
         which one can be dealt clear of every other ring, will do — and the
         pick is made among those alone, by the same weights. None: the flight
         is planned as any other and the ring waits for a later bounce. */
      var fit = [], fitW = 0, chosen = null;
      if (gapWant) {
        for (var g = 0; g < cands.length; g++) {
          if (cands[g].beats < 2) continue;
          cands[g].gap = fitGap(px, py, cands[g].v, cands[g].beats, b0, gapWant);
          if (cands[g].gap) { fit.push(cands[g]); fitW += cands[g].w; }
        }
      }
      if (fit.length) {
        var pg = Rand.range(0, fitW);
        for (g = 0; g < fit.length; g++) { pg -= fit[g].w; if (pg <= 0) { chosen = fit[g]; break; } }
        if (!chosen) chosen = fit[fit.length - 1];
      }
      // Nothing inside the comfort band: take the likeliest exact solution
      // anyway. It is still a real parabola onto a real ring, only harsher.
      else if (!cands.length) chosen = loose;
      else {
        var total = 0, n;
        for (n = 0; n < cands.length; n++) {
          cands[n].w *= spanW[cands[n].beats] / sum[cands[n].beats];
          total += cands[n].w;
        }
        var pick = Rand.range(0, total);
        for (n = 0; n < cands.length; n++) { pick -= cands[n].w; if (pick <= 0) { chosen = cands[n]; break; } }
        if (!chosen) chosen = cands[cands.length - 1];
      }
      lastStyle = st;
      // A landing in the lower third of the bowl resets the break counter: that
      // is the ball touching the floor, which is what the pattern is built on.
      sinceLow = chosen && chosen.y1 > C.y + lim * 0.34 ? 0 : sinceLow + 1;
      return chosen;
    }

    // A ring is launched for every planned bounce: it is the surface the ball
    // will turn around on, and it closes onto the rim exactly on that beat.
    function spawnRing(slot, kind) {
      var span = travelBeats() * reach;
      // Never born with or before a gap ring that lands ahead of it: it would
      // enter alongside it, or inside it and slower, and the gap ring would
      // sweep across it (addGap). It follows it in, `gapLead` behind.
      if (slot > gapAfter) span = Math.min(span, slot - gapBorn - CONFIG.gapLead);
      // `land` is the radius the ring reaches on its beat (the rim, but for a
      // gap ring); `kicks` are the shoves a rewind tap gave it (kickAt).
      var ring = { kind: kind || "", hit: slot, born: slot - span, span: span, land: arenaR,
                   r: spawnR, s0: spawnR, color: BIO.rings[colorIdx++ % BIO.rings.length],
                   pulse: 0, struck: false, kicks: [], spin: Rand.range(-0.6, 0.6) };
      /* A phantom or a fragile ring carries its fate from birth — dark or
         bright, broken or whole — and keeps it hidden until `fateLead` (`fragileLead`) beats
         before the ball (reveal). Drawing it here keeps the round seeded. */
      if (ring.kind === "phantom") ring.fate = Rand.chance(CONFIG.phantomDark) ? "dark" : "";
      // A fragile ring that lands on the rim is one that holds: the ones
      // doomed to break are dealt in mid-flight, never here (fitGap).
      if (ring.kind === "fragile") ring.fate = "hold";
      rings.push(ring);
      if (ring.kind) announce(ring.kind);
      return ring;
    }

    // Every kind but the plain ring and the dark one is special (seriesLen).
    function special(kind) { return !!kind && kind !== "dark"; }
    // Nothing of the level's rules in the opening pulse (`steadyFor`, the
    // round's own metronome), while the round is held, nor in the finale.
    function opening() { return !RULES.length || held || steady || Round.elapsed() < CONFIG.steadyFor; }

    /* The special kind the next ring is planned to be, or "" in a calm. When
       a calm runs out a new series is drawn: another kind than the last one
       wherever the level has a choice, one to `seriesLen` rings long. */
    function planned() {
      if (opening() || calm > 0) return "";
      if (!phrase) {
        var pool = [], i;
        for (i = 0; i < RULES.length; i++) if (special(RULES[i])) pool.push(RULES[i]);
        if (!pool.length) return "";
        if (pool.length > 1 && pool.indexOf(lastSeries) >= 0) pool.splice(pool.indexOf(lastSeries), 1);
        var k = Rand.pick(pool), top = CONFIG.seriesLen[1];
        if (CONFIG.seriesMax[k]) top = Math.min(top, CONFIG.seriesMax[k]);
        var n = Rand.int(CONFIG.seriesLen[0], Math.max(CONFIG.seriesLen[0], top));
        phrase = { kind: k, n: n, left: n, tries: 0 };
        lastSeries = k;
      }
      return phrase.kind;
    }

    /* The kind of the next LANDING ring. Planned special: that kind, unless
       it cannot land there — a rewind while a gap ring is still on screen
       would shove the rings round it back out unevenly, and across it — and
       then a plain ring and the series waits. In a calm: plain, or dark at
       RATE, never three dark in a row (the ball would bounce on its own for
       too long). The gap ring is not a landing ring and is dealt with its
       flight (fitGap). */
    function pickKind(slot, plan) {
      var i;
      if (plan) {
        if (plan === "rewind") {
          for (i = 0; i < rings.length; i++) if (rings[i].mid && leavesAt(rings[i]) >= slot) return "";
        }
        return plan;
      }
      if (opening() || RULES.indexOf("dark") < 0 || !Rand.chance(RATE)) return "";
      if (lastKind === "dark" && prevKind === "dark") return "";
      return "dark";
    }

    /* The odds the next fragile ring breaks. A fragile ring landing right
       after one that broke has to hold — the ball needs a surface to bounce
       on between them — so a plain `fragileBreak` would leave fewer broken
       than asked for: the odds lean toward the share owed so far. Nothing on
       screen tells one fate from the other, so the lean cannot be read. */
    function breakOdds() {
      var owed = CONFIG.fragileBreak * (fragN + 1) - fragBroke;
      return clamp(CONFIG.fragileBreak + owed * 0.3, 0.2, 0.9);
    }

    /* One ring dealt, in the order they land. The series' kind counts it
       down, and its last ring opens the calm, sized so that about RATE of
       the rings are special; a simple ring pays one ring of the calm off. A
       series that could not be dealt (no flight to carry a gap ring, a
       rewind held back) is retried a few times, then dropped for a short
       calm. */
    function dealt(kind, plan) {
      if (special(kind)) {
        if (--phrase.left > 0) return;
        var c = phrase.n * (1 - RATE) / Math.max(0.05, RATE);
        calm = Math.max(1, Math.round(c + Rand.range(-0.5, 0.5)));
        phrase = null;
      } else if (plan) {
        if (++phrase.tries >= 4) { phrase = null; calm = 1; }
      } else if (calm > 0) calm--;
    }

    // The first ring of a kind a player ever meets names its rule (NAMED_KINDS).
    function announce(kind) {
      if (NAMED_KINDS[kind] === 1) Notify.learn(kind);
    }

    // `inward`: the flight leaves a gap ring's bright part, not the rim (see below).
    function addSeg(px, py, b0, inward) {
      // One segment deals exactly one ring, in landing order — a gap ring
      // cuts its flight and is its landing — so the phrases are counted here.
      var plan = planned();
      /* A fragile ring's fate is drawn HERE, before the flight is planned,
         because the flight depends on it: one that will break must not be
         a surface the ball counts on. It is dealt like a gap ring, on a beat
         a long flight passes over, and the ball flies straight through where
         it stood. The player sees the same cracked ring either way. */
      var breaks = plan === "fragile" && (phrase.pend || Rand.chance(breakOdds()));
      var want = plan === "gap" ? { dark: Rand.chance(CONFIG.gapDark) } : breaks ? { pass: true } : null;
      var f = (inward && planFlight(px, py, true, want, b0)) || planFlight(px, py, false, want, b0);
      // Remember what this bounce did, so the next two are pushed elsewhere.
      prevA = lastA; lastA = f.a1; lastBeats = f.beats;
      var seg = { b0: b0, b1: b0 + f.beats, T: f.T, x0: px, y0: py,
                  vx: f.v.vx, vy: f.v.vy, x1: f.x1, y1: f.y1 };
      segs.push(seg);
      /* A gap ring is a surface like any other, dark parts included: the
         flight is cut where it crosses the ball, the ball bounces off it
         there, and that ring is the landing — the rim's is never dealt. */
      var gap = f.gap ? dealGap(f.gap) : null;
      if (gap && gap.kind === "fragile") {
        // Crossed in mid-flight and never bounced on: the flight goes on to
        // the rim, whose ring is the phrase's next one.
        prevKind = lastKind; lastKind = "fragile";
        phrase.pend = false; fragN++; fragBroke++;
        dealt("fragile", plan);
        plan = planned();
        gap = null;
      } else if (breaks) {
        /* No flight here could carry it: the break is not turned into a ring
           that holds — it waits for the next bounce, with a simple ring
           landing meanwhile. */
        phrase.pend = true;
      }
      if (gap) {
        var u = (gap.hit - b0) * period();
        seg.b1 = gap.hit; seg.T = u; seg.x1 = gap.x; seg.y1 = gap.y;
        seg.ring = gap; seg.color = gap.color; seg.bar = true;
        lastA = Math.atan2(gap.y - C.y, gap.x - C.x); prevKind = lastKind; lastKind = "";
        dealt("gap", plan);
        return seg;
      }
      var kind = pickKind(b0 + f.beats, plan === "gap" || breaks && !f.gap ? "" : plan);
      prevKind = lastKind; lastKind = kind;
      if (kind === "fragile") fragN++;
      dealt(kind, plan);
      seg.ring = spawnRing(seg.b1, lastKind);
      seg.color = seg.ring.color;
      if (lastKind === "sticky") addStick(seg);
      return seg;
    }

    /* A sticky ring holds the ball: the bounce is followed by a segment that is
       not a flight at all, the ball riding the rim for `stickBeats` while the
       ring turns with it. The ring is re-armed for the beat it bursts on (see
       the ring pass in update), and the next flight is solved from wherever
       the ride left the ball. */
    function addStick(seg) {
      var lim = arenaR - CONFIG.ballR, a0 = Math.atan2(seg.y1 - C.y, seg.x1 - C.x);
      // Ride up whichever flank the ball landed on, so it is never carried
      // across the floor of the bowl into the very spot it came from.
      var da = (Math.cos(a0) >= 0 ? -1 : 1) * CONFIG.stickRide * Rand.range(0.7, 1.2);
      var a1 = a0 + da;
      var st = { stick: true, b0: seg.b1, b1: seg.b1 + CONFIG.stickBeats, a0: a0, da: da, lim: lim,
                 x0: seg.x1, y0: seg.y1, x1: C.x + Math.cos(a1) * lim, y1: C.y + Math.sin(a1) * lim,
                 ring: seg.ring, color: seg.color };
      seg.ring.release = st.b1; seg.ring.ride = st;
      segs.push(st);
      prevA = lastA; lastA = a1;
    }

    /* A gap ring — a MIXED ring, dark parts between bright ones — is dealt
       on a beat a long flight passes over, sized to the ball's distance from
       the centre ON that beat: it sweeps in and stops on the ball in
       mid-flight, its edge on the ball's like the rim, and the ball bounces
       off it whatever part it meets (addSeg). Its parts stand still — a
       turning part could not be read off the ball's arc — and are laid so
       that the ball meets a dark part (`dark`: no tap) or a bright one (a
       tap), somewhere along it rather than always dead in its middle
       (`gapSlide`). Either way the right answer is a perfect and the ring
       breaks. Where the ball lands close enough to a seam to touch both
       parts, both answers are right (gapJudge). */
    /* What the bounce off a gap ring asks for, read off where the ball meets
       it: "tap" on a bright part, "free" on a dark one, "either" when the ball
       is within `gapEdge` of a seam — touching both parts, or near enough that
       the eye cannot honestly tell, and the player is never punished for that. */
    function gapJudge(ring, a) {
      var third = TAU / 3, gw = CONFIG.gapWidth;
      var x = ((a - ring.phase) % third + third) % third;          // 0 = a dark part's middle
      var seam = Math.min(Math.abs(x - gw), Math.abs(x - (third - gw)));
      if (seam * ring.land < CONFIG.ballR + CONFIG.gapEdge) return "either";
      return x < gw || x > third - gw ? "free" : "tap";
    }
    /* The gap ring a flight (`v` from P, `beats` long, leaving on `b0`) can
       carry, or null. It closes in at the speed every ring does — `spawnR` to
       the rim in `travelBeats` — so nothing about it rushes before the ball
       has gone through: only the dive past it speeds up (radiusAt). Every
       beat the flight passes over is tried, from a random one, and the first
       that keeps clear of every ring already dealt is the one. A ring landing
       LATER cannot meet it — spawnRing holds its birth back behind this
       one's, so it trails behind. */
    function fitGap(px, py, v, beats, b0, want) {
      var now = Beat.beats(), k0 = Rand.int(1, beats - 1);
      for (var j = 0; j < beats - 1; j++) {
        var k = 1 + (k0 - 1 + j) % (beats - 1), u = k * period();
        var x = px + v.vx * u, y = py + v.vy * u + 0.5 * CONFIG.gravity * u * u;
        var d = Math.sqrt((x - C.x) * (x - C.x) + (y - C.y) * (y - C.y));
        if (d < arenaR * 0.4) continue;                   // too small a ring to read
        // A fragile ring doomed to break is sized THROUGH the ball, which
        // flies across it; a gap ring stops on the ball's edge, like the rim.
        var a = Math.atan2(y - C.y, x - C.x), land = want.pass ? d : d + CONFIG.ballR;
        var span = travelBeats() * (spawnR - land) / (CONFIG.spawnR - arenaR);
        var ring = { kind: "gap", hit: b0 + k, born: b0 + k - span, span: span, land: land, mid: true,
                     x: x, y: y, r: spawnR, s0: spawnR, pulse: 0, struck: false, kicks: [], spin: 0 };
        if (want.pass) {
          ring.kind = "fragile"; ring.fate = "break"; ring.spin = Rand.range(-0.6, 0.6);
        } else {
          ring.phase = a + CONFIG.gapWidth * CONFIG.gapSlide * Rand.range(-1, 1) + (want.dark ? 0 : Math.PI / 3);
          ring.judge = gapJudge(ring, a);
        }
        // Dealt too late to cover that run-up at that speed, or not clear.
        if (ring.born >= now && clearOf(ring, ring.born)) return ring;
      }
      return null;
    }
    function dealGap(ring) {
      ring.color = BIO.rings[colorIdx++ % BIO.rings.length];
      rings.push(ring);
      gapAfter = ring.hit; gapBorn = Math.max(gapBorn, ring.born);
      announce(ring.kind);
      return ring;
    }

    /* A ring's radius at beat `t` on its own schedule (a rewind kick aside: it
       is back to nothing before the landing), and the beat it leaves the
       screen: a gap ring on its beat (broken or hidden, see passRing), any
       other a CLOSE window past its landing — or past the end of the ride it
       holds the ball for. */
    function radiusAt(ring, t) {
      if (ring.release && t >= ring.hit) return arenaR;
      var S = ring.s0 || spawnR;
      return S + (ring.land - S) * clamp((t - ring.born) / ring.span, 0, 1);
    }
    function leavesAt(ring) {
      if (ring.kind === "gap") return ring.hit;
      return (ring.release || ring.hit) + MAXWIN;
    }
    // Does a gap ring keep `gapClear` from every ring on screen with it, from
    // beat `t0` to the beat it leaves? Off the frame (past ~0.9 spawnR) a
    // crossing is not seen and does not count.
    function clearOf(g, t0) {
      var vis = spawnR * 0.9, end = leavesAt(g);
      for (var t = t0; t <= end; t += 0.05) {
        var rg = radiusAt(g, t);
        if (rg > vis) continue;
        for (var i = 0; i < rings.length; i++) {
          var o = rings[i];
          // A rewind landing before it is gone would shove it, and the rings
          // round it, back out unevenly — even before it is on screen.
          if (o.kind === "rewind" && !o.struck && o.hit <= end) return false;
          if (o.done || t > leavesAt(o)) continue;
          var ro = radiusAt(o, t);
          if (ro <= vis && Math.abs(ro - rg) < CONFIG.gapClear) return false;
        }
      }
      return true;
    }

    /* A rewind tap: every ring still closing in is shoved back out, then rushes
       in again — and still lands on its beat, because a kick is an offset
       that is back to nothing half a beat before the landing (kickAt). It
       lies to the eye and never to the ear. */
    function rewind(src) {
      var now = Beat.beats();
      for (var i = 0; i < rings.length; i++) {
        var r = rings[i], left = r.hit - now;
        if (r === src || r.struck || r.done || r.held || left < 1.2) continue;
        r.kicks.push({ t0: now, d: left - 0.5, a: CONFIG.rewindPush * Math.min(1, (left - 0.5) / 2.5) });
        r.kickCol = src.color;              // the shoved ring glows in it (drawRing)
      }
      rewindFx(src);
    }
    /* A rewind tapped is Neon's big moment, dressed like a chain payoff:
       stacked shockwaves out of the rim, rays and a double burst off the
       ball, the frame in the ring's colour and its own callout — and every
       ring it shoves back glows as it goes. Juice only: it pays what the tap
       pays, so the objectives are untouched. */
    function rewindFx(src) {
      spawnShock(arenaR, "#ffffff", 2.2);
      spawnShock(arenaR, src.color, 1.8);
      spawnShock(Math.max(0, arenaR - 70), src.color, 1.3);
      spawnRays(ball.x, ball.y, src.color, 14);
      sparks(ball.x, ball.y, { color: "#ffffff", count: 18, speed: 520, size: 6, life: 0.5 });
      sparks(ball.x, ball.y, { color: src.color, count: 26, speed: 460, size: 7, life: 0.6 });
      Fx.flash(src.color, 0.3);
      Fx.shake(14, 0.3);
      Overlay.vignette(src.color, 1, 500);
      Sound.clip("rewind", 0.3);
    }
    // Out fast, then back in on an accelerating curve that flattens onto the
    // ring's own speed just before it lands.
    function kickAt(ring, now) {
      var off = 0;
      for (var i = 0; i < ring.kicks.length; i++) {
        var k = ring.kicks[i], x = (now - k.t0) / k.d;
        if (x <= 0 || x >= 1) continue;
        off += k.a * (x < 0.2 ? Math.sin(x / 0.2 * Math.PI / 2) : Math.pow(1 - (x - 0.2) / 0.8, 2));
      }
      return off;
    }

    function ringRadius(ring, now) {
      if (ring.held) return arenaR;
      return radiusAt(ring, now) + kickAt(ring, now);
    }

    // Keep the chain of bounces planned a full ring flight ahead, so every ring
    // gets its whole run-up before the ball needs it.
    function planAhead(now) {
      if (leaving) return;
      var guard = 0, horizon = now + travelBeats() * reach + 1;
      /* THE FINALE. The clock, read in beats: once a flight would start
         within `finale` beats of the round's end, the rings left are COUNTED
         — exactly `finale` of them, and nothing is dealt after the last. They
         are a plain pulse, one ring a beat (no long flight, none of the
         level's rules: `opening`, planFlight), for two reasons that are one:
         a countdown is only read on a steady beat, and ten rings a beat
         apart end on the clock, which a chart with empty beats in it could
         not promise. The pulse starts two beats BEFORE the count (`steady`):
         a long flight dealt right ahead of it would otherwise jump the line
         the count starts on, and the tenth ring would land past the clock —
         and past the stretch of music the round is cut to. What follows the
         last is the ball's way out (addExit), and what says all this to the
         player is the figure in the bowl (drawFinale). */
      var endBeat = now + Round.left() / period();
      while (segs.length && segs[segs.length - 1].b1 < horizon && guard++ < 16) {
        var last = segs[segs.length - 1];
        if (endBeat - last.b1 <= CONFIG.finale + 2) steady = true;
        if (!finale && endBeat - last.b1 <= CONFIG.finale) finale = { from: last.b1, left: CONFIG.finale, n: 0, pop: 0 };
        if (finale) {
          if (finale.left <= 0) { addExit(last); return; }
          finale.left--;
          finalHits.push(addSeg(last.x1, last.y1, last.b1, last.bar).b1);
        } else addSeg(last.x1, last.y1, last.b1, last.bar);
      }
    }

    /* THE WAY OUT — how a round ends. After its last ring the ball takes one
       more arc, a beat long, down to the floor of the bowl. No ring is waiting
       there: the ball goes through where one would have caught it, keeps
       falling and leaves the frame, and the round ends as it does (update).

       It replaced an object that closed in on the ball once the clock was out
       (a red spiked ring, then a camera shutter): whatever closes on the ball
       in this game reads as a ring to tap, and one that no tap answers was
       never understood. Nothing new comes in now. The rings stop, and a ball
       with nothing left to bounce on falls out — which is the game's own
       physics, and needs no explaining.

       The landing is aimed at the floor, a little to the far side of where the
       ball stands, so the arc crosses the bowl and the fall is short whatever
       rim the last ring was on. */
    function addExit(last) {
      var lim = arenaR - CONFIG.ballR, T = period();
      var a = Math.PI / 2 + clamp((last.x1 - C.x) / lim, -1, 1) * 0.55;
      var qx = C.x + Math.cos(a) * lim, qy = C.y + Math.sin(a) * lim;
      var v = solve(last.x1, last.y1, qx, qy, T);
      segs.push({ exit: true, b0: last.b1, b1: last.b1 + 1, T: T, x0: last.x1, y0: last.y1,
                  vx: v.vx, vy: v.vy, x1: qx, y1: qy, color: last.color });
      leaving = true;
    }
    /* THE FINALE's figure — how many rings are left, in the middle of the
       bowl: as big as the bowl takes, pale, lying on the ground under the
       rings and the ball like the numbers of a film leader. The bowl's
       centre is the one place of the round nothing else is drawn on (a ring
       stops at the rim), and it is where the eye already is. It lands on
       each beat with a small swell and grows more present as it runs down:
       by 3, 2, 1 nobody is surprised that the rings stop. */
    function drawFinale() {
      var n = finale.n, near = 1 - n / CONFIG.finale, px = arenaR * 0.92 * (1 + finale.pop * finale.pop * 0.16);
      ctx.font = cfont(px); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.globalAlpha = 0.24 + near * 0.2 + finale.pop * 0.3; ctx.fillStyle = "#ffffff";
      ctx.fillText(String(n), C.x, C.y + px * 0.04);
      ctx.globalAlpha = 0.5 + near * 0.3 + finale.pop * 0.2; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
      ctx.strokeText(String(n), C.x, C.y + px * 0.04);
      ctx.globalAlpha = 1;
    }
    // Is the ball, halo included, wholly off the frame?
    function offFrame() {
      var m = CONFIG.ballR * 3;
      return ball.y > view.h + m || ball.y < -m || ball.x < -m || ball.x > view.w + m;
    }

    // Place the ball on its current parabola, straight off the musical clock —
    // no integration, so it cannot drift away from the ring waiting for it.
    function placeBall(now) {
      var s = segs[0], u = (now - s.b0) * period();
      if (s.stick) {                         // held by a sticky ring: ride the rim
        var k = clamp((now - s.b0) / (s.b1 - s.b0), 0, 1), a = s.a0 + s.da * k * k * (3 - 2 * k);
        ball.x = C.x + Math.cos(a) * s.lim; ball.y = C.y + Math.sin(a) * s.lim;
        ball.vx = 0; ball.vy = 0;
        s.ring.spinA = a;
        return;
      }
      ball.x = s.x0 + s.vx * u;
      ball.y = s.y0 + s.vy * u + 0.5 * CONFIG.gravity * u * u;
      ball.vx = s.vx; ball.vy = s.vy + CONFIG.gravity * u;
    }

    // The ball reaches the rim and the ring turns it around. The impact is worth
    // its own kick of juice whether or not the player tapped it.
    // The end of a sticky ride is the burst, which the ring pass plays.
    function bounce(seg) {
      if (seg.stick) return;
      sparks(seg.x1, seg.y1, { color: seg.color, count: 6, speed: 280, size: 5, life: 0.35 });
      spawnShock(seg.bar ? seg.ring.land : arenaR, seg.color, 0.5);
      if (seg.ring.kind === "sticky") Sound.clip("stick", 0.14);
    }

    /* =====================================================================
       Lead-in — hold the round until the bed is actually playing.
       `Beat.locked()` turns true as soon as the music has a grid to lock onto;
       when there is no track at all (muted, or a decode the WebView refused)
       `leadInMax` lets the round go anyway and the clock falls back to dt.
       ===================================================================== */
    function hold(dt) {
      heldT += dt;
      // Hold the clock at full: waiting for the bed must not eat into the run.
      Round.reset();
      if (!readyPop) {
        readyPop = true;
        Pop.show("score", { word: "Get ready", sub: "On the beat", hold: 700, at: "upper" });
      }
      if (startAt === null && (Beat.locked() || heldT >= CONFIG.leadInMax)) {
        startAt = Beat.on() ? Beat.next(1) + CONFIG.leadInBeats : Beat.beats();
        /* Arm the whole chain now, not on the drop. The first bounce is only a
           beat or two after the ball leaves the centre, but its ring needs a
           full flight of run-up — planning here is what buys it: the rings fly
           in *during* the lead-in, over the music, and the arena is already
           populated by the time the ball starts falling. Nothing lands before
           `startAt`, so none of them can be missed while the round is held.  */
        addSeg(C.x, C.y - 90, startAt);
        planAhead(startAt);
      }
      /* Float the ball on the spot, easing the bob out as the drop approaches
         so it is exactly on the launch point when the flight takes over. The
         rim behind it flares on every beat, so the tempo is readable before the
         first ring even gets close.                                          */
      var settle = startAt === null ? 1 : clamp((startAt - Beat.beats()) / CONFIG.leadInBeats, 0, 1);
      ball.x = C.x;
      ball.y = C.y - 90 + Math.sin(tAnim * 2.4) * 24 * settle;
      ball.vx = 0; ball.vy = 0;
      trail.length = 0;
    }

    function release() {
      held = false;
      Fx.flash("#ffffff", 0.18);
      Pop.show("score", { word: "Go!", hold: 200, at: "upper" });
    }

    // A ring of energy expanding from the centre. As it sweeps past each ring
    // it lights that ring up, so one tap ripples through the whole stack.
    function spawnShock(startR, color, power) {
      shockwaves.push({ r: Math.max(0, startR), color: color, power: power || 1,
        speed: 640 + (power || 1) * 260, life: 0, maxLife: 0.55 + (power || 1) * 0.15, hit: {} });
    }
    function spawnRays(x, y, color, n) {
      for (var i = 0; i < n; i++) {
        rays.push({ x: x, y: y, a: (i / n) * Math.PI * 2 + Rand.range(-0.1, 0.1),
          len: Rand.range(120, 260), life: 0, maxLife: 0.45, color: color });
      }
    }

    function addScore(amount, color) {
      score += amount;
      HUD.setScore(score);
      HUD.punch(color);
    }

    // Every ring that leaves play (tapped OR missed) is one scoring chance. We
    // tally what a flawless chain would have scored for the exact same set of
    // chances: that is the 100% reference the stars measure against.
    function chance() {
      idealCombo++;
      maxScore += Math.round(10 * idealCombo * 2);                            // a solid GOOD
      if (idealCombo % CONFIG.chainEvery === 0) maxScore += idealCombo * 20;   // ideal chain bonus
    }

    function popRing(ring, tier, gained) {
      /* THE SOUND FIRST. This runs inside the tap's handler, and everything
         under these two lines costs main-thread time before it returns — on
         a slow phone, milliseconds between the finger and the plink.
         Pitch climbs with the chain for a rising, satisfying ladder of hits:
         the sample is pitched by the timing tier, then by the combo depth. */
      Sound.clip("hit", 0.3, tier.rate + Math.min(combo, 14) * 0.045);
      // A PERFECT gets a bright confirmation layered on top of the plink.
      if (tier.name === "Perfect") Sound.clip("perfect", 0.1, 1 + Math.min(combo, 10) * 0.02);
      // Juice scales with the combo: the deeper the chain, the bigger the bang.
      var cf = Math.min(2.4, 1 + combo * 0.14);
      sparks(ball.x, ball.y, { color: ring.color, count: Math.round(tier.parts * cf), speed: 420, size: 6, life: 0.5 });
      if (tier.name === "Perfect") sparks(ball.x, ball.y, { color: "#ffffff", count: Math.round(5 * cf), speed: 500, size: 5, life: 0.45 });
      // The ring is not removed here: it is the surface the ball is about to
      // bounce on. It is marked spent, drawn as a ghost, and cleared the instant
      // the ball actually reaches it (see the ring pass in update).
      ring.struck = true;
      if (ring.kind === "rewind") rewind(ring);
      addScore(gained, tier.color);
      spawnShock(arenaR, tier.color, Math.min(2.2, 0.6 + combo * 0.12));
      ballPop = 1; hitFx = Math.min(1, 0.5 + combo * 0.06);
      // The grade rides out of the impact point as a comic pop, tinted (and
      // sized) by the timing tier — see the SKIN block — and the gain floats
      // under it. Kept under one beat so two callouts never stack up while a
      // chain is running. The grade alone: the combo is the counter's.
      Pop.show("score", { word: tier.name, cls: tier.pop,
                          at: { x: clamp(ball.x, 200, view.w - 200), y: ball.y - 56 },
                          enter: 200, hold: 150, exit: 320 });
      Pop.text(clamp(ball.x, 200, view.w - 200), ball.y - 6, "+" + gained, { color: tier.color, size: 22, life: 0.6, tier: 1 });
      /* Flash and shake are deliberately NOT scaled by the combo: a chain lands
         one hit per beat, and a combo-scaled flash never decays in the 0.47 s in
         between — the screen just sits white. The escalation lives in the
         particles, the shockwaves and the rising pitch instead. */
      if (Q > 1) Fx.flash("#ffffff", tier.flash * 0.5);   // a full-frame fill: the first thing a slow phone gives up
      Fx.shake(tier.shake * Math.min(1.4, cf), 0.22);
    }

    // Fired every `chainEvery` hits: stacked shockwaves, radial rays, an edge
    // pulse and a bonus — the payoff for a clean chain. It has no callout of
    // its own (the counter is what says it, counterStep) and NO SOUND either:
    // a tier is heard in the hits' own rising pitch, and the one sound the
    // chain owns is the one of its breaking (counterBreak).
    function triggerChain() {
      var col = ballColor();
      spawnShock(arenaR, "#ffffff", 2.2);
      spawnShock(arenaR, col, 1.7);
      spawnShock(Math.max(0, arenaR - 60), col, 1.3);
      spawnRays(ball.x, ball.y, col, 12);
      sparks(ball.x, ball.y, { color: "#ffffff", count: 22, speed: 520, size: 6, life: 0.55 });
      sparks(ball.x, ball.y, { color: col, count: 26, speed: 460, size: 7, life: 0.6 });
      var bonus = combo * 20;
      addScore(bonus, col);
      Fx.flash("#ffffff", 0.7);
      Fx.shake(16, 0.35);
      // What the bonus paid floats out of the counter that has just grown.
      var cp = counterAt();
      Pop.text(cp.x + 190 * cp.s, cp.y, "+" + bonus, { color: TIERS[0].color, size: 22, life: 0.6, tier: 1 });
      Overlay.vignette(col, 1, 600);                     // edge glow in ball colour
    }

    // Tap: grade the ring nearest to its landing and score it, else break the
    // chain. "Nearest" is measured in beats, not pixels — the ring lands on the
    // ball on its beat, so the gap that matters is the timing one.
    function onDown(p) {
      if (held) return;                     // the lead-in is not part of the run
      /* The clock at the instant the finger landed (`p.t`, the touch's own
         timestamp), not at the frame in progress: the handler runs when the
         main thread lets it, and on a phone that is a frame late the grade
         must not be. */
      var now = p && p.t ? Beat.at(p.t) : Beat.beats(), best = null, bestGap = 1e9;
      for (var i = 0; i < rings.length; i++) {
        if (rings[i].struck || rings[i].done) continue;   // already scored, waiting for the ball
        var gap = Math.abs(rings[i].hit - now);
        if (gap < bestGap) { bestGap = gap; best = rings[i]; }
      }
      // A ring just left alone (a dark ring, a dark part, a broken fragile
      // ring, each bounced off) was paid as a perfect: a tap still inside its
      // window is a tap on it, and takes that back — but on a gap ring's seam,
      // where a tap was right too, it is simply the tap the player meant.
      if (lastFree && Math.abs(now - lastFree.hit) <= MAXWIN && Math.abs(now - lastFree.hit) < bestGap) {
        var lf = lastFree;
        lastFree = null;
        if (lf.either) return;
        score -= lf.gained; HUD.setScore(score); stats.perfect--;
        return spoil(lf.ring);
      }
      if (!best) return;
      // A ring that wants to be left alone: the tap IS the mistake.
      if (bestGap <= MAXWIN && noTap(best)) return spoil(best);
      if (bestGap <= MAXWIN) {
        var tier = TIERS[TIERS.length - 1];
        for (var t = 0; t < TIERS.length; t++) { if (bestGap <= TIERS[t].win) { tier = TIERS[t]; break; } }
        // The bounce off a gap ring's bright part is read, not timed: a tap on it is a perfect.
        if (best.kind === "gap") tier = TIERS[0];
        counterStep();
        coachHits++;
        stats[tier.name.toLowerCase()]++;
        chance();
        var gained = Math.round(10 * combo * tier.mult);
        popRing(best, tier, gained);
        if (combo % CONFIG.chainEvery === 0) triggerChain();
      } else {
        /* Aimed at a ring the frame has just written off: the tap was inside
           its window by its own timestamp, and its handler ran after the
           frame that counted the ring missed. One mistake, already said. */
        if (Math.abs(now - lastMiss) <= MAXWIN) { lastMiss = -1e9; return; }
        // Mistimed tap: break the chain (no score penalty — stay forgiving).
        // No ring within 0.7 of a beat means the ball is mid-flight over a beat
        // no ring lands on: name it, because reading the arc is the whole skill.
        Sound.clip("miss", 0.1);            // heard before anything is drawn
        counterBreak(); stats.miss++;
        Pop.show("score", { word: bestGap > 0.7 ? Lang.t("Empty beat") : Lang.t("Miss"), cls: "pop-miss", hold: 180,
                            at: { x: clamp(ball.x, 200, view.w - 200), y: ball.y - 56 } });
        Fx.shake(5, 0.2);
      }
    }

    // Tapped a ring that wanted to be left alone: the chain breaks there.
    function spoil(ring) {
      ring.struck = true; ring.spoiled = true;
      Sound.clip("dark", 0.5);              // heard before anything is drawn
      counterBreak(); stats.miss++;
      var word = ring.kind === "gap" ? "Dark part" : ring.kind === "fragile" ? "Broken ring" : "Dark ring";
      Pop.show("score", { word: Lang.t(word), cls: "pop-miss", hold: 180,
                          at: { x: clamp(ball.x, 200, view.w - 200), y: ball.y - 56 } });
      Fx.shake(6, 0.22);
    }

    /* A ring left alone as it should be — a dark ring, a dark part of a gap
       ring on the bounce off it, or a broken fragile ring as the ball flies
       through where it stood: holding back IS the
       beat played right, so it is a step of the combo graded PERFECT. A tap
       that still comes inside its window spoils it (onDown), but on a seam. */
    function letAlone(ring) {
      var tier = TIERS[0];
      counterStep();
      stats.perfect++;
      chance();
      var gained = Math.round(10 * combo * tier.mult);
      popRing(ring, tier, gained);
      if (combo % CONFIG.chainEvery === 0) triggerChain();
      lastFree = { ring: ring, hit: ring.hit, gained: gained, either: ring.judge === "either" };
    }

    // An untapped ring has gone by: the chance is spent and the chain breaks.
    function missRing(ring) {
      lastMiss = ring.hit;
      sparks(ball.x, ball.y, { color: ring.color, count: 5, speed: 260, size: 5, life: 0.4 });
      counterBreak(); chance();            // missed the beat (still a chance faced)
      stats.miss++;                        // a ring let by is a miss like a bad tap
      Sound.clip("miss", 0.07, 1.15);      // quiet: the tap was never made
    }

    // A sticky ring that has caught the ball is re-armed for its burst.
    function holdRing(ring) {
      ring.held = true; ring.struck = false; ring.hit = ring.release;
    }
    function burstRing(ring) {
      for (var i = 0; i < 6; i++) {
        var a = (ring.spinA || 0) + i * Math.PI / 3;
        sparks(C.x + Math.cos(a) * arenaR, C.y + Math.sin(a) * arenaR,
                 { color: ring.color, count: 6, speed: 300, size: 6, life: 0.45 });
      }
      spawnShock(arenaR, ring.color, 1.2);
      Fx.shake(8, 0.2);
      Sound.clip("burst", 0.75);
    }
    /* `fateLead` beats before the ball a phantom ring shows its face, and
       `fragileLead` beats before it a fragile one breaks or holds. A phantom becomes the ring it was all
       along — a plain one or a dark one — and keeps `phantom` for its glyph
       to fade out on; a broken fragile ring is left as debris that fades out,
       its cracks with it, before the ball flies through it, and wants no tap
       (noTap). One that held keeps its cracks until it is tapped. */
    function fateLead(ring) { return ring.kind === "fragile" ? CONFIG.fragileLead : CONFIG.fateLead; }
    function reveal(ring, now) {
      ring.shown = now;
      if (ring.kind === "phantom") {
        ring.kind = ring.fate; ring.phantom = true; ring.pulse = 1.2;
        ringBurst(ring, ring.fate === "dark" ? "#c4a1ff" : ring.color, 4);
        Sound.clip("reveal", 0.2);
      } else if (ring.fate === "break") {
        ring.broke = true;
        ringBurst(ring, "#ffffff", 3);
        ringBurst(ring, ring.color, 5);
        Sound.clip("shatter", 0.2);
      } else {
        ring.pulse = 1;                     // it held: lit once, its cracks fade
      }
    }
    // Sparks all round a ring, at its current radius.
    function ringBurst(ring, color, count) {
      for (var j = 0; j < 8; j++) {
        var a = j * TAU / 8 + ring.spin;
        sparks(C.x + Math.cos(a) * ring.r, C.y + Math.sin(a) * ring.r,
                 { color: color, count: count, speed: 240, size: 5, life: 0.4 });
      }
    }

    // A gap ring breaks where the ball strikes it.
    function shatter(ring, x, y) {
      sparks(x, y, { color: ring.color, count: 12, speed: 380, size: 5, life: 0.45 });
      sparks(x, y, { color: "#ffffff", count: 5, speed: 300, size: 4, life: 0.35 });
      Sound.clip("shatter", 0.2);
    }

    /* One ring's life past its beat. A gap ring breaks on the bounce: tapped
       or spoiled, or left alone where leaving it was right (a dark part, a
       seam); a bright part left alone hides and waits out its window. A sticky
       ring comes past its landing twice: once to catch the ball, once to
       burst. A broken fragile ring is a dark ring's: left alone on its beat. */
    function passRing(ring, i, now) {
      if (ring.kind === "gap") {
        if (!ring.done) {
          if (ring.struck) {
            if (now >= ring.hit) { ring.done = ring.broken = true; shatter(ring, ball.x, ball.y); }
          } else if (ring.judge !== "tap" && now >= ring.hit) {
            ring.done = ring.broken = true; letAlone(ring); shatter(ring, ball.x, ball.y);
          } else if (now > ring.hit + MAXWIN) {
            ring.done = ring.broken = true; missRing(ring);
          } else if (now >= ring.hit) {
            // Bounced off untapped: out of sight at once (the ball flies back
            // across where it stood), still there for a late tap to grade.
            ring.gone = true;
          }
        }
        if (ring.broken) rings.splice(i, 1);
        return;
      }
      if (ring.struck) {
        if (now < ring.hit) return;                        // the ball has not hit it yet
        if (ring.kind === "sticky" && !ring.held) return holdRing(ring);
        if (ring.held) burstRing(ring);
        rings.splice(i, 1);
      } else if (noTap(ring)) {
        if (now >= ring.hit) { rings.splice(i, 1); letAlone(ring); }
      } else if (now > ring.hit + MAXWIN) {
        missRing(ring);
        if (ring.kind === "sticky" && !ring.held) return holdRing(ring);
        if (ring.held) burstRing(ring);
        rings.splice(i, 1);
      }
    }

    function update(dt) {
      tAnim += dt;
      var now = Beat.beats();
      if (END) endCurve(Round.elapsed());   // before anything plans a flight

      // Music first: the ball stays put until the bed is audible. The rings are
      // already on their way in by then — hold() arms the chain, not release().
      if (held) {
        hold(dt);
        if (startAt !== null && now >= startAt) release();
      }
      if (!held) {
        // Walk the plan forward: every segment that has run out is a bounce, and
        // the segment that follows was solved from its landing point.
        planAhead(now);
        while (segs.length > 1 && now >= segs[0].b1) { bounce(segs[0]); segs.shift(); }
        placeBall(now);
        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 16) trail.shift();
      }

      /* Close the rings in. A ring's radius is a straight interpolation from
         spawnR down to the rim over its flight, so it lands on the rim — and on
         the ball, which the plan has arriving there at the same instant — on
         its beat. A struck ring hangs on as a ghost until the ball reaches it,
         an untapped one for one CLOSE window past the bounce (still tappable,
         see onDown) and is then a miss.                                       */
      for (var i = rings.length - 1; i >= 0; i--) {
        rings[i].r = ringRadius(rings[i], now);
        if (rings[i].fate != null && rings[i].shown == null && !rings[i].struck
            && now >= rings[i].hit - fateLead(rings[i])) reveal(rings[i], now);
        passRing(rings[i], i, now);
      }

      /* THE ENDLESS RUN ends at the FIRST fault: whatever counts a miss (a bad
         tap, a ring tapped that wanted leaving, a ring let by) has bumped
         `stats.miss`, and the frame after a tap or a missed ring says so. The
         figure in the clock's slot counts the rings played right, written when
         it changes and never from the tap's own handler. */
      if (END) {
        if (stats.miss > 0) return end();
        var ps = stats.perfect + stats.good + stats.ok + stats.close;
        if (ps !== passed) { passed = ps; HUD.setRight(String(ps), "Rings"); }
      }

      counterUpdate(dt);

      // The finale's figure: the rings still to land, one fewer on each of their beats.
      if (finale) {
        var landed = 0;
        for (var fi = 0; fi < finalHits.length; fi++) if (now >= finalHits[fi]) landed++;
        var fn = now >= finale.from ? CONFIG.finale - landed : 0;
        if (fn !== finale.n) { finale.n = fn; finale.pop = 1; }
        if (finale.pop > 0) finale.pop = Math.max(0, finale.pop - dt * 4);
      }

      // The way out: the last flight has no ring at its end, and the round is
      // over the moment the ball has left the frame.
      if (!held && segs.length === 1 && segs[0].exit && offFrame()) return end();

      // Shockwaves expand and light up each ring the front passes through.
      for (var s = shockwaves.length - 1; s >= 0; s--) {
        var sw = shockwaves[s];
        sw.life += dt; sw.r += sw.speed * dt;
        for (var ri = 0; ri < rings.length; ri++) {
          if (!sw.hit[ri] && Math.abs(rings[ri].r - sw.r) < 26) {
            sw.hit[ri] = 1;
            rings[ri].pulse = Math.min(1.4, rings[ri].pulse + sw.power);
            var d = ballDist() || 1;
            sparks(C.x + rings[ri].r * (ball.x - C.x) / d,
                     C.y + rings[ri].r * (ball.y - C.y) / d,
                     { color: rings[ri].color, count: 3, speed: 220, size: 4, life: 0.35 });
          }
        }
        if (sw.life >= sw.maxLife) shockwaves.splice(s, 1);
      }
      for (var rp = 0; rp < rings.length; rp++) {
        if (rings[rp].pulse > 0) rings[rp].pulse = Math.max(0, rings[rp].pulse - dt * 3.2);
      }
      for (var ry = rays.length - 1; ry >= 0; ry--) {
        rays[ry].life += dt;
        if (rays[ry].life >= rays[ry].maxLife) rays.splice(ry, 1);
      }
      if (ballPop > 0) ballPop = Math.max(0, ballPop - dt * 4);
      if (hitFx > 0) hitFx = Math.max(0, hitFx - dt * 2.5);
    }

    function render() {
      govFrame();
      var bc = ballColor();
      var now = Beat.beats(), beat = Beat.pulse(1);

      drawGround(beat);
      if (finale && finale.n > 0) drawFinale();

      /* The rim (where every ring lands and where the ball turns around), the
         dotted guide along the ball's flight and the marker on its landing spot
         are all deliberately NOT drawn: the closing rings and the ball itself
         carry the read, and the arena stays clean.                            */

      // Rings — plain solid strokes (no shadowBlur: it wrecks the frame rate).
      // The ring inside the timing window reads "hot" via a wider translucent
      // stroke behind it. Hot means tappable, so the window it lights up over is
      // exactly the one onDown grades against. A struck ring is a pale ghost:
      // already scored, still there for the ball to bounce off.
      // Each ring is an element of the round's entrance (Enter), landing on
      // the arena's centre from the outermost in.
      for (var i = 0; i < rings.length; i++) {
        var ring = rings[i];
        if (ring.gone) continue;
        if (ring.r - RING_PAD > edgeFar) continue;       // still wholly past the corners
        var hot = !ring.struck && !ring.done && !noTap(ring) && Math.abs(ring.hit - now) <= MAXWIN;
        if (!Enter.begin(C.x, C.y)) continue;
        drawRing(ring, Math.max(1, ring.r), hot, now);
        Enter.end();
      }

      // Shockwave fronts.
      for (var sw = 0; sw < shockwaves.length; sw++) {
        var w = shockwaves[sw], wp = 1 - w.life / w.maxLife;
        if (wp <= 0) continue;
        ctx.globalAlpha = wp * 0.85; ctx.strokeStyle = w.color; ctx.lineWidth = 2 + w.power * 4;
        ctx.beginPath(); ctx.arc(C.x, C.y, Math.max(1, w.r), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // The combo counter: over the rings that sweep through its band, under
      // the ball.
      // Nothing of it under x3, but what a broken chain left in the air.
      var cat = counterAt();
      if ((combo >= COUNTER_FROM || cnt.brk || cnt.fl.length) && Enter.begin(cat.x, cat.y)) { drawCounter(cat, bc, beat); Enter.end(); }

      // Ball trail — one stroked streak of the recent path.
      if (trail.length > 1) {
        ctx.globalAlpha = Math.min(0.85, 0.5 + combo * 0.03);
        ctx.strokeStyle = bc;
        ctx.lineWidth = CONFIG.ballR * (0.8 + Math.min(0.6, combo * 0.05));
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(trail[0].x, trail[0].y);
        for (var t = 1; t < trail.length; t++) ctx.lineTo(trail[t].x, trail[t].y);
        ctx.stroke(); ctx.globalAlpha = 1;
      }

      // Milestone rays shooting out of the ball.
      for (var r2 = 0; r2 < rays.length; r2++) {
        var ry = rays[r2], rp = 1 - ry.life / ry.maxLife;
        if (rp <= 0) continue;
        var l = ry.len * (0.4 + 0.6 * (1 - rp));
        ctx.globalAlpha = rp * 0.8; ctx.strokeStyle = ry.color; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ry.x + Math.cos(ry.a) * 18, ry.y + Math.sin(ry.a) * 18);
        ctx.lineTo(ry.x + Math.cos(ry.a) * (18 + l), ry.y + Math.sin(ry.a) * (18 + l));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Ball — cheap "glow" from concentric circles: halo + body + core. The
      // halo breathes on the beat so the ball itself keeps the tempo. The
      // last element of the entrance to land.
      if (Enter.begin(ball.x, ball.y)) {
        drawBall(bc, beat);
        Enter.end();
      }
    }

    /* =====================================================================
       THE COMBO COUNTER — the round's one instrument, and what the round is
       played for: a chain that must not break.

       It stands right under the score, big, and it is the only place the
       combo is written: the grade callouts say "Perfect" or "OK" and nothing
       else, and the mega bonus has no callout of its own.

       IT IS THERE ONCE THERE IS A CHAIN TO SHOW: from x3 (COUNTER_FROM). A
       round opens with nothing under the score, x1 and x2 are two hits and
       not yet a chain, and a player finding the beat does not watch a figure
       flicker between x0 and x1. It pops in on the third hit; a chain broken
       under x3 breaks nothing on screen, and one broken above it shatters
       and leaves the place empty until the next third hit.

       THE FIGURE BURNS, and the fire is the gauge (lab/combo.html, style
       BLAZE, composed there: the look below is that page's *Copy settings*).
       A tier every `chainEvery` hits up to 20, the last one at 30, and each
       one is a bigger figure under a taller flame:

         x0–2    nothing
         x3–4    lit: embers and a first wisp
         x5–19   a flame that climbs and widens tier by tier
         x20     white-hot
         x30     a blue flame

       Every hit throws embers and punches the figure; a tier lands on a
       flare. The whole block leans — tilted and slanted, the way a figure on
       fire would be drawn — and carries no word and no pips: the flame says
       how far the chain has come.

       A BROKEN CHAIN BREAKS IT, like glass (the page's CRYSTAL break): white
       cracks run across the figure it had reached, for a breath, and it
       falls in shards, leaving nothing behind them. Losing x27 has to cost
       the eye something.

       Cost, which is what a fire is watched for: the flames are additive
       ellipses, capped at FLAME_MAX (fewer under the governor, Q) and drawn
       from a pool (no garbage in a round), their colours read off a table
       built once. The FIGURE is a stamp: stroked twice and filled through a
       gradient, it is painted when the combo changes (twice a second) and
       blitted in between (blitFigure). No shadowBlur. The
       shards are cut from ONE sprite, painted once per break into a canvas
       kept for the next.
       ===================================================================== */
    var CTIERS = [ { at: 0, size: 62 }, { at: 5, size: 76 }, { at: 10, size: 88 },
                   { at: 15, size: 100 }, { at: 20, size: 112 }, { at: 30, size: 124 } ];
    // The composition, as the lab page copied it — but for the size, which the
    // page had at 0.8 and the round wanted whole.
    var CSIZE = 1, CTILT = -10 * Math.PI / 180, CSLANT = 0.3;
    var FLAME_MAX = 150, FLAME_RATE = [16, 60, 100, 140, 185, 230];   // alive at most; born per second, by tier
    var BRK_HOLD = 0.14, BRK_FALL = 0.85, BRK_BACK = 0.42;           // seconds: the cracks, the fall, the new figure
    var COUNTER_FROM = 3;                                            // the first combo the counter shows
    var FIRE = ["#ffffff", "#fff3a6", "#ffc233", "#ff7b00", "#d62828", "#5a0b0b"];
    var FIRE_BLUE = ["#ffffff", "#d7f3ff", "#7fd8ff", "#3b82ff", "#2b3fd6", "#120a5a"];
    var HEAT = [ ["#e3dccf", "#b8ad9a", "#8d8473"],      // cold
                 ["#fff3b0", "#ffb703", "#e63946"],      // lit
                 ["#ffffff", "#ffe680", "#ff8a00"],      // white-hot
                 ["#ffffff", "#bfe6ff", "#3b82ff"] ];    // blue
    var cnt, brkCv = null, cFam = null, cW = 0, fireLut = null, flPool = [];
    var FLAME_Q = [0.35, 0.65, 1];        // the governor's share of the fire: alive at most, and born
    var figCv = null, figKey = "", figW = 0, figH = 0, figK = 1;   // the figure's sprite, and what it shows
    /* The figure as a sprite, repainted when what it shows changes — the
       text, its heat, the pixels it is shown at — and blitted at `sc` around
       (0, y) in the block's own units. */
    function blitFigure(text, t, lit, sc, y, s) {
      var px = CTIERS[t].size, k = Math.max(1, (view.dpr || 1) * s * 1.3), pad = 14;
      var key = text + "|" + t + "|" + (lit ? 1 : 0) + "|" + k.toFixed(2);
      if (key !== figKey) {
        ctx.font = cfont(px);
        var w = Math.ceil(ctx.measureText(text).width) + pad * 2, h = Math.ceil(px * 1.1) + pad * 2;
        if (!figCv) figCv = document.createElement("canvas");
        if (figCv.width < Math.ceil(w * k) || figCv.height < Math.ceil(h * k)) {
          figCv.width = Math.max(figCv.width, Math.ceil(w * k)); figCv.height = Math.max(figCv.height, Math.ceil(h * k));
        }
        var g = figCv.getContext("2d");
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, figCv.width, figCv.height);
        g.setTransform(k, 0, 0, k, w / 2 * k, h / 2 * k);
        paintFigure(g, text, px, t, lit, 0, 0);
        // Painted in a stand-in face while the game's own is loading: not kept, painted again.
        figKey = document.fonts && document.fonts.status !== "loaded" ? "" : key;
        figW = w; figH = h; figK = k;
      }
      ctx.drawImage(figCv, 0, 0, Math.ceil(figW * figK), Math.ceil(figH * figK),
                    -figW * sc / 2, y - figH * sc / 2, figW * sc, figH * sc);
    }
    function counterTier(n) {
      var t = 0;
      for (var i = 1; i < CTIERS.length; i++) if (n >= CTIERS[i].at) t = i;
      return t;
    }
    function counterReset() {
      if (cnt) for (var i = 0; i < cnt.fl.length; i++) flPool.push(cnt.fl[i]);
      cnt = { punch: 0, up: 0, tier: 0, fl: [], spawn: 0, brk: null };
    }
    /* Where it stands: hung right under the score. The HUD's band is 168
       tall and the score's caption ends some 57 px above its foot, so the
       figure's TOP is pinned COUNTER_TOP above Layout.top, under that caption
       with the room its tilt needs (the right end of a wide figure rides some
       20 px higher), between the two side plates — and it grows DOWNWARD from
       there, so every tier sits as close to the score as the first. What is
       returned is its centre, which is what it is drawn, tilted and punched
       around. Scaled to the room between the HUD and the bowl: a playable's
       is shorter than the web's, a tall phone's longer. The flames climb
       behind the HUD, which is drawn over the canvas. */
    var COUNTER_TOP = 34, COUNTER_MID = 0.42;      // px above Layout.top; the centre, in figure sizes under the top
    function counterAt() {
      var room = Math.max(120, (C.y - arenaR) - Layout.top);
      var s = clamp(room / 217, 0.7, 1.15) * CSIZE;
      return { x: C.x, y: Layout.top - COUNTER_TOP + CTIERS[cnt.tier].size * COUNTER_MID * s, s: s };
    }
    // The game's own face where the build carries one (web), the system's otherwise.
    function cfont(px) {
      if (cFam === null) {
        var cs = null;
        try { cs = getComputedStyle(document.documentElement); } catch (e) {}
        cFam = (cs && cs.getPropertyValue("--web-font").replace(/^\s+|\s+$/g, "")) || "-apple-system,Segoe UI,Roboto,sans-serif";
        cW = (cs && parseInt(cs.getPropertyValue("--web-fw"), 10)) || 800;
      }
      return cW + " " + Math.round(px) + "px " + cFam;
    }
    /* A flame's colour over its life, white to ember: two tables of 24 "rgb()"
       strings, built once, so a frame of fire builds no string at all. */
    function fireCol(blue, k) {
      if (!fireLut) {
        fireLut = [[], []];
        for (var p = 0; p < 2; p++) {
          var pal = p ? FIRE_BLUE : FIRE;
          for (var i = 0; i < 24; i++) {
            var x = i / 24 * (pal.length - 1), j = Math.floor(x), u = x - j;
            var c0 = parseInt(pal[j].slice(1), 16), c1 = parseInt(pal[j + 1].slice(1), 16);
            fireLut[p].push("rgb(" + Math.round((c0 >> 16 & 255) * (1 - u) + (c1 >> 16 & 255) * u) + ","
                                   + Math.round((c0 >> 8 & 255) * (1 - u) + (c1 >> 8 & 255) * u) + ","
                                   + Math.round((c0 & 255) * (1 - u) + (c1 & 255) * u) + ")");
          }
        }
      }
      return fireLut[blue ? 1 : 0][Math.min(23, Math.floor(k * 24))];
    }
    /* One particle of the fire, out of the pool: a flame (kind 0, additive,
       shrinking as it climbs) or an ember (kind 1, a dot that falls back).
       Local units: the block's own, before its tilt. */
    function flame(kind, x, y, vx, vy, ay, max, size, grow, blue) {
      if (cnt.fl.length >= FLAME_MAX * FLAME_Q[Q]) return;
      var f = flPool.pop() || {};
      f.kind = kind; f.x = x; f.y = y; f.vx = vx; f.vy = vy; f.ay = ay; f.life = 0; f.max = max;
      f.size = size; f.grow = grow; f.blue = blue;
      cnt.fl.push(f);
    }
    // Half the width the fire is born along: the figure's foot, near enough.
    function footOf(n, t) { return CTIERS[t].size * 0.3 * String("x" + n).length; }

    // One more step of the chain.
    function counterStep() {
      combo++;
      if (combo > bestCombo) { bestCombo = combo; HUD.setLeft("x" + bestCombo, "Max combo"); }
      var t = counterTier(combo), blue = t >= 5, i, n;
      cnt.punch = 1;
      // embers off the hit, once the figure is there to throw them
      for (i = 0, n = combo >= COUNTER_FROM ? 6 + t * 2 : 0; i < n; i++) {
        var a = -Math.PI * Rand.range(0.1, 0.9), sp = Rand.range(160, 420);
        flame(1, 0, 10, Math.cos(a) * sp, Math.sin(a) * sp, 500, Rand.range(0.4, 0.8), Rand.range(2, 4), 0, blue);
      }
      if (t > cnt.tier) {
        cnt.tier = t; cnt.up = 1;
        // the flare of a tier: a sheet of big flames, thrown wide
        for (i = 0; i < 46; i++) {
          var big = Rand.range(16, 34), life = Rand.range(0.35, 0.7);
          flame(0, Rand.range(-150, 150), Rand.range(0, 40), Rand.range(-220, 220), -Rand.range(200, 560), 0, life, big, -big / life * 0.8, blue);
        }
      }
    }
    /* The chain is broken: the figure it had reached is what breaks — and,
       past BREAK_FROM, it is HEARD. The mistake has its own quiet sound
       where it was made (a miss, a dark ring); this is what it cost, and it
       is the loudest thing the round plays, louder the longer the chain that
       went. A short chain breaks in silence: a player finding the beat loses
       x3 again and again, and a crash on each of them would be a punishment
       for learning. The figure shatters whatever its length. */
    var BREAK_FROM = 10;                  // the sound is for a chain strictly longer than this
    function counterBreak() {
      var n = combo;
      combo = 0;
      if (n >= COUNTER_FROM) shatterCounter(n);   // under it, nothing was on screen to break
      if (n > BREAK_FROM) Sound.clip("break", clamp(0.55 + n * 0.03, 0.55, 0.95));
      cnt.tier = 0; cnt.punch = 0; cnt.up = 0;
    }
    /* The figure, in its heat: a dark edge, the gradient, a thin line of
       light. `g` is the frame's context or the break's sprite. */
    function paintFigure(g, text, px, t, lit, y, white) {
      var h = HEAT[!lit ? 0 : t >= 5 ? 3 : t >= 4 ? 2 : 1];
      g.font = cfont(px); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      var gr = g.createLinearGradient(0, y - px * 0.45, 0, y + px * 0.45);
      gr.addColorStop(0, h[0]); gr.addColorStop(0.55, h[1]); gr.addColorStop(1, h[2]);
      g.strokeStyle = t >= 5 ? "#02103a" : "#2a0a00"; g.lineWidth = 10; g.strokeText(text, 0, y);
      g.fillStyle = gr; g.fillText(text, 0, y);
      g.globalAlpha = 0.55; g.strokeStyle = "#ffffff"; g.lineWidth = 1.6; g.strokeText(text, 0, y - 1);
      g.globalAlpha = 1;
      if (white > 0) { g.globalAlpha = white; g.fillStyle = "#ffffff"; g.fillText(text, 0, y); g.globalAlpha = 1; }
    }
    function shatterCounter(n) {
      var at = counterAt(), t = counterTier(n), px = CTIERS[t].size, text = "x" + n, pad = 22;
      // The sprite is painted in the block's own units, at the pixels it is shown at.
      var k = Math.max(1, (view.dpr || 1) * at.s);
      ctx.font = cfont(px);
      var w = Math.ceil(ctx.measureText(text).width) + pad * 2, h = Math.ceil(px * 1.1) + pad * 2;
      // One sprite, kept: resized only when a bigger figure needs it.
      if (!brkCv) brkCv = document.createElement("canvas");
      if (brkCv.width < Math.round(w * k) || brkCv.height < Math.round(h * k)) {
        brkCv.width = Math.round(w * k); brkCv.height = Math.round(h * k);
      }
      var g = brkCv.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, brkCv.width, brkCv.height);
      g.setTransform(k, 0, 0, k, w / 2 * k, h / 2 * k);
      paintFigure(g, text, px, t, true, 0, 0);
      // Cut it: a grid of cells, each split along a diagonal into two shards.
      var cols = clamp(Math.round(w / 66), 3, 7), rows = clamp(Math.round(h / 90), 2, 4), cw = w / cols, ch = h / rows, shards = [], r, c, half;
      for (r = 0; r < rows; r++) {
        for (c = 0; c < cols; c++) {
          for (half = 0; half < 2; half++) {
            var mx = (c + (half ? 0.67 : 0.33)) * cw - w / 2, my = (r + (half ? 0.67 : 0.33)) * ch - h / 2;
            var d = Math.sqrt(mx * mx + my * my) || 1, sp = Rand.range(176, 462);
            shards.push({ c: c, r: r, half: half, flip: (c + r) % 2,
                          x: 0, y: 0, a: 0,
                          vx: mx / d * sp + Rand.range(-70, 70),
                          vy: my / d * sp * 0.7 - Rand.range(120, 380),
                          va: Rand.range(-7, 7) });
          }
        }
      }
      // The cracks: five broken lines from the heart of the figure out to its edges.
      var cracks = [], i, j;
      for (i = 0; i < 5; i++) {
        var x0 = Rand.range(-30, 30), y0 = Rand.range(-10, 10), x1 = Rand.range(-w / 2, w / 2), y1 = (i % 2 ? 1 : -1) * h / 2;
        var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, pts = [x0, y0];
        for (j = 1; j < 6; j++) {
          var u = j / 6, o = Rand.range(-16, 16) * Math.sin(u * Math.PI);
          pts.push(x0 + dx * u - dy / l * o, y0 + dy * u + dx / l * o);
        }
        pts.push(x1, y1);
        cracks.push(pts);
      }
      cnt.brk = { t: 0, w: w, h: h, cw: cw, ch: ch, k: k, size: px, shards: shards, cracks: cracks };
      sparks(at.x, at.y, { color: "#e8fbff", count: 10, speed: 420, size: 6, life: 0.6 });
      sparks(at.x, at.y, { color: "#86d4ff", count: 8, speed: 300, size: 5, life: 0.5 });
    }
    function counterUpdate(dt) {
      var b = cnt.brk, t = cnt.tier, i;
      if (cnt.punch > 0) cnt.punch = Math.max(0, cnt.punch - dt * 6);
      if (cnt.up > 0) cnt.up = Math.max(0, cnt.up - dt * 1.8);
      if (b) {
        var before = b.t;
        b.t += dt;
        if (before < BRK_BACK && b.t >= BRK_BACK) cnt.punch = Math.max(cnt.punch, 0.7);   // the new figure pops in
        if (b.t > BRK_HOLD) {
          for (i = 0; i < b.shards.length; i++) {
            var sh = b.shards[i];
            sh.vy += 1900 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.a += sh.va * dt;
          }
        }
        if (b.t >= BRK_HOLD + BRK_FALL) cnt.brk = null;
      }
      // The fire: born along the figure's foot, drawn in toward its middle as it climbs.
      if (combo >= COUNTER_FROM && !held) {
        var w = footOf(combo, t), blue = t >= 5;
        cnt.spawn += FLAME_RATE[t] * FLAME_Q[Q] * dt;
        while (cnt.spawn >= 1) {
          cnt.spawn -= 1;
          var big = Rand.range(9, 18) * (1 + t * 0.12), life = Rand.range(0.3, 0.6) * (1 + t * 0.14), fx = Rand.range(-w, w);
          flame(0, fx, CTIERS[t].size * 0.3 + Rand.range(-8, 8), -fx * Rand.range(0.4, 1.1) + Rand.range(-24, 24),
                -Rand.range(120, 250) * (1 + t * 0.22), -180, life, big, -big / life * 0.9, blue);
        }
      } else cnt.spawn = 0;
      for (i = cnt.fl.length - 1; i >= 0; i--) {
        var f = cnt.fl[i];
        f.life += dt;
        if (f.life >= f.max) { flPool.push(f); cnt.fl[i] = cnt.fl[cnt.fl.length - 1]; cnt.fl.pop(); continue; }
        f.vy += f.ay * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      }
    }

    function drawCounter(at, bc, beat) {
      var t = cnt.tier, b = cnt.brk, i, f, k, sz;
      ctx.save();
      // The block's pose: its place, its size, its tilt, its slant (top to the right).
      ctx.translate(at.x, at.y); ctx.scale(at.s, at.s); ctx.rotate(CTILT); ctx.transform(1, 0, -CSLANT, 1, 0, 0);

      // The fire, under the figure: additive, so where flames cross they burn brighter.
      ctx.globalCompositeOperation = "lighter";
      for (i = 0; i < cnt.fl.length; i++) {
        f = cnt.fl[i];
        if (f.kind !== 0) continue;
        k = f.life / f.max; sz = Math.max(0.5, f.size + f.grow * f.life);
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.4) * 0.36;
        ctx.fillStyle = fireCol(f.blue, k);
        ctx.beginPath(); ctx.ellipse(f.x, f.y, sz * 0.72, sz * 1.55, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;

      // The figure, from x3 — and after a break, not before the shards are falling.
      if (combo >= COUNTER_FROM && (!b || b.t >= BRK_BACK)) {
        var sc = 1 + cnt.punch * cnt.punch * 0.26 + cnt.up * cnt.up * 0.32 + (t >= 2 ? beat * beat * 0.05 : 0);
        var fy = t >= 3 ? Math.sin(tAnim * 23) * 1.4 : 0;
        // A tier's white flash is painted live, for the quarter second it lasts; the rest is the sprite.
        if (cnt.up > 0.5) paintFigure(ctx, "x" + combo, CTIERS[t].size * sc, t, true, fy, (cnt.up - 0.5) * 2);
        else blitFigure("x" + combo, t, true, sc, fy, at.s);
      }

      // The figure that broke: cracked and whole for a breath, then in shards.
      if (b) {
        var dw = b.w, dh = b.h, kk = b.k;
        // It broke where it stood: lower than where a first tier's figure stands.
        ctx.translate(0, (b.size - CTIERS[t].size) * COUNTER_MID);
        if (b.t <= BRK_HOLD) {
          var sx = Math.sin(tAnim * 95) * 3, grown = b.t / BRK_HOLD, j, m, cr;
          ctx.drawImage(brkCv, 0, 0, dw * kk, dh * kk, -dw / 2 + sx, -dh / 2, dw, dh);
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2; ctx.lineJoin = "round";
          for (i = 0; i < b.cracks.length; i++) {
            cr = b.cracks[i]; m = Math.max(2, Math.ceil(cr.length / 2 * grown));
            ctx.beginPath(); ctx.moveTo(cr[0] + sx, cr[1]);
            for (j = 1; j < m; j++) ctx.lineTo(cr[j * 2] + sx, cr[j * 2 + 1]);
            ctx.stroke();
          }
        } else {
          var fade = clamp(1 - (b.t - BRK_HOLD) / BRK_FALL, 0, 1);
          ctx.globalAlpha = Math.min(1, fade * 1.6) * 0.92;
          for (i = 0; i < b.shards.length; i++) {
            var sh = b.shards[i];
            var cx0 = sh.c * b.cw, cy0 = sh.r * b.ch;          // the cell, in the sprite
            ctx.save();
            ctx.translate(sh.x + (cx0 + b.cw / 2 - dw / 2), sh.y + (cy0 + b.ch / 2 - dh / 2));
            ctx.rotate(sh.a);
            // One triangle of the cell: which diagonal alternates like a checker.
            ctx.beginPath();
            var hw = b.cw / 2, hh = b.ch / 2;
            if (sh.flip) {
              if (sh.half) { ctx.moveTo(hw, -hh); ctx.lineTo(hw, hh); ctx.lineTo(-hw, hh); }
              else { ctx.moveTo(-hw, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(-hw, hh); }
            } else {
              if (sh.half) { ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh); ctx.lineTo(-hw, hh); }
              else { ctx.moveTo(-hw, -hh); ctx.lineTo(hw, -hh); ctx.lineTo(hw, hh); }
            }
            ctx.closePath(); ctx.clip();
            ctx.drawImage(brkCv, cx0 * kk, cy0 * kk, b.cw * kk, b.ch * kk, -hw, -hh, b.cw, b.ch);
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
      }

      if (b) ctx.translate(0, -(b.size - CTIERS[t].size) * COUNTER_MID);

      // The embers, over everything: dots that fall back.
      for (i = 0; i < cnt.fl.length; i++) {
        f = cnt.fl[i];
        if (f.kind !== 1) continue;
        ctx.globalAlpha = Math.min(1, (1 - f.life / f.max) * 1.6);
        ctx.fillStyle = f.blue ? "#9fd8ff" : "#ffd166";
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    /* =====================================================================
       The biome's look. A DESIGN is what a ring is, a LOOK how the ball is
       drawn; a KIND is a mark laid over the design, and it is the same mark
       in every biome — chevrons out for a rewind ring, drops of glue for a
       sticky one, cracks for a fragile one, little ghosts for a phantom
       one, black between violet edges for a dark one, the gaps themselves
       for a gap ring — because NOVA deals all six over one design, and a rule must read by its SHAPE whatever it is painted with. All of it is plain strokes and fills:
       no shadowBlur, the glow is a wider translucent stroke underneath.
       ===================================================================== */

    /* =====================================================================
       The ground — the biome's kaleidoscope, ANIMATED (CONFIG.biomes,
       `ground`). Every biome is a different MOVEMENT, not only a different
       palette, because five tints of one turning picture read as one place:

         tunnel  NEON     neon octagons born at the centre on every beat and
                          flung out at an accelerating pace, over the shards
         hive     AMBER   two honeycombs turning against each other and
                          breathing over two beats — the moiré between them
                          never settles
         spiral   ECLIPSE a spiral turning on itself, the oldest hypnotic
                          illusion (it reads as an endless fall inward),
                          crescents drifting the other way above it
         frost    GLACIER a snowflake, and two sets of rings whose centres
                          drift apart and together: interference fringes
         warp     NOVA    a starburst, and streaks of light rushing out of the
                          centre, surging on the beat

       Discs (a kaleidoscope, a spiral, a set of rings) are built ONCE, wide
       enough to cover the frame from the arena's centre at any angle, and
       drawn as one rotated blit. Everything else is a few strokes in one
       path. The cache is keyed on what it is made of — the biome, the disc,
       its resolution — and rebuilt only when one of them changes. All of it
       stays dark and in the hues opposite the rings: it moves under them, it
       never competes with them.

       WHAT IT COSTS IS AREA, and it was most of the frame (measured:
       tools/lab/bench-chainring.mjs). So: the first disc is opaque and
       covers the frame, and nothing is filled under it; a disc is never
       built past one texel per design pixel (the ground is soft and dark —
       at 1.5 it was a 2900 px texture sampled across the whole screen, every
       frame); the beat glow is a small sprite over the arena, not a gradient
       over the frame; GLACIER's two sets of rings are two discs, where they
       were a hundred and twenty circles stroked per frame; and the governor
       (Q) lowers the resolution and takes the second layer out before the
       frame rate goes.
       ===================================================================== */
    var discs = {};
    function disc(id, R, res, build) {
      var key = BIO.look + "|" + id + "|" + R + "|" + res;
      if (!discs[key]) discs[key] = build();
      return discs[key];
    }
    function blit(cv, R, angle, scale, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(C.x, C.y); ctx.rotate(angle); ctx.scale(scale, scale);
      ctx.drawImage(cv, -R, -R, R * 2, R * 2);
      ctx.restore();
    }
    function drawGround(beat) {
      var g = BIO.ground, k;
      var far = 0, cx = [0, view.w], cy = [0, view.h], i, j;
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++)
        far = Math.max(far, Math.sqrt((cx[i] - C.x) * (cx[i] - C.x) + (cy[j] - C.y) * (cy[j] - C.y)));
      far = Math.ceil(far + 40);                      // + the shake's reach
      // The first disc's texels per design px, and the layers over it (one step softer).
      // On Qg, not Q: a level lost in mid-round must not rebuild the discs there (govFit).
      var res = Math.min(view.dpr || 1, Qg > 1 ? 1 : Qg ? 0.75 : 0.5), res2 = res * 0.75;
      var key = BIO.look + "|" + far + "|" + res;
      if (key !== kalKey) {                           // a new biome, a new frame or a new level of quality
        for (k in discs) if (discs.hasOwnProperty(k)) freeCanvas(discs[k]);
        discs = {};
        kalKey = key;
        // The beat glow: a radial fade of the biome's light, small, stretched over the arena.
        glowCv = freeCanvas(glowCv);
        glowCv = document.createElement("canvas");
        glowCv.width = glowCv.height = 128;
        var gc = glowCv.getContext("2d"), gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
        gg.addColorStop(0, rgba(g.glow, 1));
        gg.addColorStop(1, rgba(g.glow, 0));
        gc.fillStyle = gg;
        gc.fillRect(0, 0, 128, 128);
      }
      var b = Beat.beats(), t = tAnim, seed = CONFIG.biomes.indexOf(BIO) * 7 + 1;
      var breath = 0.5 - 0.5 * Math.cos(b * Math.PI);  // 0..1 over two beats
      /* No fill under it: the first disc is opaque, reaches past the farthest
         corner at any angle (`far`) and is never drawn under scale 1. */

      if (g.style === "tunnel") {
        blit(disc("k", far, res, function () { return kaleido(g, far, res, seed, true); }), far, t * g.spin, 1, 1);
        tunnel(g, b, t, far);
      } else if (g.style === "hive") {
        blit(disc("k", far, res, function () { return kaleido(g, far, res, seed, true); }), far, t * g.spin, 1 + 0.05 * breath, 1);
        if (Qg > 0) blit(disc("k2", far, res2, function () { return kaleido(g, far, res2, seed + 3, false); }), far, -t * g.spin * 1.7, 1.12 - 0.05 * breath, 0.75);
      } else if (g.style === "spiral") {
        blit(disc("s", far, res, function () { return spiral(g, far, res); }), far, -t * 0.9, 1, 1);
        if (Qg > 0) blit(disc("k", far, res2, function () { return kaleido(g, far, res2, seed, false); }), far, t * g.spin, 1 + 0.04 * breath, 0.7);
      } else if (g.style === "frost") {
        blit(disc("k", far, res, function () { return kaleido(g, far, res, seed, true); }), far, t * g.spin, 1 + 0.03 * breath, 1);
        if (Qg > 0) fringes(g, t, far, res2);
      } else {
        blit(disc("k", far, res, function () { return kaleido(g, far, res, seed, true); }), far, t * g.spin, 1, 1);
        warp(g, b, t, far, beat);
      }
      // The ground breathes on the beat, under everything else.
      var gr = arenaR * 1.3;
      ctx.globalAlpha = 0.05 + 0.12 * beat * beat;
      ctx.drawImage(glowCv, C.x - gr, C.y - gr, gr * 2, gr * 2);
      ctx.globalAlpha = 1;
    }

    // NEON: an octagon born at the centre on every beat, flung outward on an
    // exponential so it seems to come at the eye; ten in flight at once.
    function tunnel(g, b, t, far) {
      var n = 10, k, v;
      ctx.lineJoin = "round";
      for (k = 0; k < n; k += (Q ? 1 : 2)) {
        var age = (b - Math.floor(b)) + k;           // beats since it was born
        var r = 14 * Math.exp(age * Math.log(far / 14) / n);
        var a = Math.min(1, age) * (1 - age / n);
        ctx.globalAlpha = 0.42 * a;
        ctx.strokeStyle = (Math.floor(b) - k) % 2 ? g.glow : g.ink[2];
        ctx.lineWidth = 2.5 + age * 1.4;
        ctx.beginPath();
        for (v = 0; v <= 8; v++) {
          var va = v * Math.PI / 4 + age * 0.12 + t * 0.15;
          if (v) ctx.lineTo(C.x + Math.cos(va) * r, C.y + Math.sin(va) * r);
          else ctx.moveTo(C.x + Math.cos(va) * r, C.y + Math.sin(va) * r);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    /* GLACIER: two sets of rings, one on the arena, breathing by a hair, and
       one whose centre wanders in a slow loop — where they cross, fringes
       sweep the frame. Each set is a disc built once (rings), blitted: as
       strokes they were sixty circles a set in one path, the costliest
       thing any biome drew per frame. The wandering set is built `wander`
       wider, so its edge never shows. */
    function fringes(g, t, far, res) {
      var wander = 34, R = far + wander;
      blit(disc("f0", R, res, function () { return ringsDisc(R, res, g.ink[2]); }), R, 0, 1 + 0.012 * Math.sin(t * 0.4), 0.32);
      ctx.save();
      ctx.translate(Math.cos(t * 0.37) * wander, Math.sin(t * 0.53) * wander);
      blit(disc("f1", R, res, function () { return ringsDisc(R, res, g.glow); }), R, 0, 1, 0.32);
      ctx.restore();
    }
    // Concentric rings 16 px apart out to R, on nothing.
    function ringsDisc(R, res, col) {
      var cv = document.createElement("canvas"), S = Math.ceil(R * 2 * res), gap = 16, k;
      cv.width = S; cv.height = S;
      var c = cv.getContext("2d");
      c.scale(res, res); c.translate(R, R);
      c.strokeStyle = col; c.lineWidth = 3;
      for (k = 1; k * gap < R; k++) { c.beginPath(); c.arc(0, 0, k * gap, 0, Math.PI * 2); c.stroke(); }
      return cv;
    }
    // NOVA: streaks of light rushing out of the centre, faster on the beat.
    // Stateless: every streak's place is a function of time and its index.
    function warp(g, b, t, far, beat) {
      var n = Q ? 70 : 36, k;
      ctx.lineCap = Q > 1 ? "round" : "butt";
      for (var pass = 0; pass < (Q > 1 ? 2 : 1); pass++) {
        ctx.strokeStyle = pass ? "#ffffff" : g.glow;
        ctx.globalAlpha = pass ? 0.25 : 0.45;
        ctx.lineWidth = pass ? 1.5 : 3;
        ctx.beginPath();
        for (k = 0; k < n; k++) {
          var a = k * 2.399963 + 0.3;                 // golden angle: evenly spread
          var u = (k * 0.6180339 + t * 0.09 + b * 0.05) % 1;
          var r0 = 20 * Math.exp(u * Math.log(far / 20));
          var r1 = r0 * (1.06 + 0.12 * u + 0.08 * beat);
          ctx.moveTo(C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0);
          ctx.lineTo(C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1);
        }
        ctx.stroke();
      }
      ctx.lineCap = "butt"; ctx.globalAlpha = 1;
    }

    /* One slice of the disc is filled with the biome's motif at random —
       a seeded random, so a biome is the same kaleidoscope every time it is
       played — and every shape is stamped 2 x fold times, turned and
       mirrored, which is what makes it a kaleidoscope. The translucent inks
       overlap into a richer weave where mirrors meet. `solid` gives it its
       ground and its vignette; without, it is a layer to lay over another. */
    function kaleido(g, R, res, seed, solid) {
      var cv = document.createElement("canvas"), S = Math.ceil(R * 2 * res);
      cv.width = S; cv.height = S;
      var c = cv.getContext("2d"), st = 2654435761 * seed % 4294967296;
      function rnd() { st = (st * 1664525 + 1013904223) % 4294967296; return st / 4294967296; }
      c.scale(res, res); c.translate(R, R);
      if (solid) {
        var base = c.createRadialGradient(0, 0, 0, 0, 0, R);
        base.addColorStop(0, g.base[0]); base.addColorStop(1, g.base[1]);
        c.fillStyle = base;
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      }
      var fold = solid ? g.fold : g.fold * 2, slice = Math.PI / fold, shapes = [], n, k, m;
      for (n = 0; n < (solid ? 26 : 14); n++) {
        shapes.push({ r: 30 + Math.pow(rnd(), 0.8) * (R - 30), a: rnd() * slice,
                      size: 18 + rnd() * 70, len: 40 + rnd() * 160,
                      ink: g.ink[Math.floor(rnd() * g.ink.length)], alpha: 0.35 + rnd() * 0.4 });
      }
      for (k = 0; k < fold; k++) {
        for (m = -1; m <= 1; m += 2) {
          c.save();
          c.rotate(k * 2 * slice);
          c.scale(1, m);
          for (n = 0; n < shapes.length; n++) motif(c, g.motif, shapes[n]);
          c.restore();
        }
      }
      if (solid) {
        // A few fine circles, the kaleidoscope's tube, and a vignette.
        c.globalAlpha = 0.18; c.strokeStyle = g.ink[0]; c.lineWidth = 2;
        for (n = 1; n <= 6; n++) { c.beginPath(); c.arc(0, 0, R * n / 6.5, 0, Math.PI * 2); c.stroke(); }
        c.globalAlpha = 1;
        var vig = c.createRadialGradient(0, 0, R * 0.35, 0, 0, R);
        vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,0.6)");
        c.fillStyle = vig;
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      }
      return cv;
    }

    // ECLIPSE: a spiral of alternating arms, darker towards the rim. Turned,
    // it seems to pour endlessly into the centre.
    function spiral(g, R, res) {
      var cv = document.createElement("canvas"), S = Math.ceil(R * 2 * res);
      cv.width = S; cv.height = S;
      var c = cv.getContext("2d"), arms = 12, w = Math.PI / arms, twist = 5.5, i, r;
      c.scale(res, res); c.translate(R, R);
      c.fillStyle = g.base[1];
      c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      for (i = 0; i < arms; i++) {
        var a0 = i * 2 * w;
        if (i % 2) continue;                          // the dark arms are the ground
        c.fillStyle = g.ink[(i / 2) % 2 ? 0 : 2];
        c.beginPath(); c.moveTo(0, 0);
        for (r = 0; r <= R; r += 8) c.lineTo(Math.cos(a0 + twist * r / R) * r, Math.sin(a0 + twist * r / R) * r);
        for (r = R; r >= 0; r -= 8) c.lineTo(Math.cos(a0 + w + twist * r / R) * r, Math.sin(a0 + w + twist * r / R) * r);
        c.closePath(); c.fill();
      }
      var vig = c.createRadialGradient(0, 0, 0, 0, 0, R);
      vig.addColorStop(0, rgba(g.base[0], 0.9)); vig.addColorStop(0.25, "rgba(0,0,0,0)");
      vig.addColorStop(0.8, "rgba(0,0,0,0.25)"); vig.addColorStop(1, "rgba(0,0,0,0.65)");
      c.fillStyle = vig;
      c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      return cv;
    }

    // One shape of a motif at polar (r, a), on the 2D context `c`.
    function motif(c, kind, sh) {
      var x = Math.cos(sh.a) * sh.r, y = Math.sin(sh.a) * sh.r, ux = Math.cos(sh.a), uy = Math.sin(sh.a);
      var w = sh.size * 0.35, i;
      c.globalAlpha = sh.alpha; c.fillStyle = sh.ink; c.strokeStyle = sh.ink;
      c.beginPath();
      if (kind === "shards") {            // NEON: long splinters pointing out
        c.moveTo(x - uy * w, y + ux * w);
        c.lineTo(x + ux * sh.len, y + uy * sh.len);
        c.lineTo(x + uy * w, y - ux * w);
        c.closePath(); c.fill();
      } else if (kind === "cells") {      // AMBER: honeycomb cells
        for (i = 0; i < 6; i++) {
          var ha = sh.a + i * Math.PI / 3;
          if (i) c.lineTo(x + Math.cos(ha) * sh.size * 0.6, y + Math.sin(ha) * sh.size * 0.6);
          else c.moveTo(x + Math.cos(ha) * sh.size * 0.6, y + Math.sin(ha) * sh.size * 0.6);
        }
        c.closePath(); c.fill();
        c.globalAlpha = sh.alpha * 0.8; c.lineWidth = 3; c.stroke();
      } else if (kind === "crescents") {  // ECLIPSE: moons cut by their shadow
        c.arc(x, y, sh.size * 0.6, 0, Math.PI * 2);
        c.arc(x + ux * sh.size * 0.28, y + uy * sh.size * 0.28, sh.size * 0.5, 0, Math.PI * 2, true);
        c.fill("evenodd");
      } else if (kind === "crystals") {   // GLACIER: rhombs along the radius
        c.moveTo(x - ux * sh.len * 0.5, y - uy * sh.len * 0.5);
        c.lineTo(x - uy * w, y + ux * w);
        c.lineTo(x + ux * sh.len * 0.5, y + uy * sh.len * 0.5);
        c.lineTo(x + uy * w, y - ux * w);
        c.closePath(); c.fill();
        c.globalAlpha = sh.alpha * 0.9; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x - ux * sh.len * 0.5, y - uy * sh.len * 0.5);
        c.lineTo(x + ux * sh.len * 0.5, y + uy * sh.len * 0.5); c.stroke();
      } else {                            // NOVA: petals of a flare
        c.ellipse(x, y, sh.len * 0.5, w, sh.a, 0, Math.PI * 2);
        c.fill();
      }
    }

    /* =====================================================================
       What a ring IS in each biome — its DESIGN (`ring` on the biome), chosen
       in lab/chainring-rings.html: crossing into a biome changes the very
       object the player watches, not only its colour.
         tube      NEON     the original line and its glow
         sprocket  AMBER    a bicycle chainring, square teeth turning outward
         chain     ECLIPSE  a loop of links, flat and edge-on by turns
         crown     GLACIER  a zigzag band, points out (outward and in the
                            biome's colour, where sudden death is red and
                            points in)
         ribbon    NOVA     a twisted band, wide facing the eye, a thread
                            where it turns away
       Every design keeps the RIM readable — the line or band the ball lands
       on sits at `r` — and every design takes the KINDS the same way: a gap
       ring is the design clipped to its three bars, a dark ring is the design
       in black between violet edges, and the rewind and sticky rings carry a
       white glyph ringed in black over whatever is under it (so do the
       fragile and phantom rings). Teeth, links and
       points each go into ONE path, so a ring is a stroke or two whatever its
       size. RA is the alpha every part of a ring is multiplied by — a ghost,
       or a gap ring fading on its way to the centre.
       ===================================================================== */
    var TAU = Math.PI * 2, RA = 1;
    function circ(r, col, w, a) {
      ctx.globalAlpha = (a == null ? 1 : a) * RA; ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.arc(C.x, C.y, Math.max(1, r), 0, TAU); ctx.stroke();
    }
    function pt(r, a) { return [C.x + Math.cos(a) * r, C.y + Math.sin(a) * r]; }
    /* A ring is mostly OFF THE FRAME for most of its life — born past the
       corners, it is wider than the screen until its last beat — and a tooth,
       a link or a point nobody sees still went into the path: at 860 px a
       chain is 225 ellipses, of which the frame shows a third. `seen` is the
       test every design puts its parts through (40 px of slack for what a
       part reaches past its own centre). */
    function seen(x, y) { return x > -40 && x < view.w + 40 && y > -40 && y < view.h + 40; }
    // A hex colour pushed toward white (k > 0) or black (k < 0).
    function tone(hex, k) {
      var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255], i;
      for (i = 0; i < 3; i++) c[i] = Math.round(k > 0 ? c[i] + (255 - c[i]) * k : c[i] * (1 + k));
      return "rgb(" + c.join(",") + ")";
    }
    var DESIGN = {
      tube: function (r, col, s) {
        if (s.hot) circ(r, col, 22, 0.22);
        circ(r, col, (s.hot ? 11 : 7) + s.pl * 6);
      },
      sprocket: function (r, col, s) {
        var n = Math.max(12, Math.round(TAU * r / 30)), rot = s.t * 0.6 * s.dir, d = TAU / n * 0.32, i, a;
        var x = C.x, y = C.y, r0 = r + 2, r1 = r + 13;
        if (s.hot) circ(r + 6, col, 30, 0.18);
        ctx.globalAlpha = RA; ctx.fillStyle = col;
        ctx.beginPath();
        for (i = 0; i < n; i++) {
          a = rot + i * TAU / n;
          if (!seen(x + Math.cos(a) * r1, y + Math.sin(a) * r1)) continue;
          ctx.moveTo(x + Math.cos(a - d * 1.2) * r0, y + Math.sin(a - d * 1.2) * r0);
          ctx.lineTo(x + Math.cos(a - d * 0.8) * r1, y + Math.sin(a - d * 0.8) * r1);
          ctx.lineTo(x + Math.cos(a + d * 0.8) * r1, y + Math.sin(a + d * 0.8) * r1);
          ctx.lineTo(x + Math.cos(a + d * 1.2) * r0, y + Math.sin(a + d * 1.2) * r0);
          ctx.closePath();
        }
        ctx.fill();
        circ(r, col, (s.hot ? 10 : 7) + s.pl * 6);
        circ(r - 7, tone(col, -0.5), 3, 0.8);
      },
      chain: function (r, col, s) {
        var n = Math.max(16, Math.round(TAU * r / 24) & ~1), rot = s.t * 0.4 * s.dir;
        var L = TAU * r / n * 0.62, flat, i, a, px, py, e, ry;
        if (s.hot) circ(r, col, 24, 0.2);
        ctx.globalAlpha = RA; ctx.strokeStyle = col; ctx.lineWidth = (s.hot ? 5 : 4) + s.pl * 2;
        for (flat = 0; flat < 2; flat++) {          // the links lying flat, then the ones edge-on
          ry = flat ? 2.5 : 7;
          ctx.beginPath();
          for (i = flat; i < n; i += 2) {
            a = rot + i * TAU / n; px = C.x + Math.cos(a) * r; py = C.y + Math.sin(a) * r;
            if (!seen(px, py)) continue;
            e = a + Math.PI / 2;
            ctx.moveTo(px + Math.cos(e) * L, py + Math.sin(e) * L);
            ctx.ellipse(px, py, L, ry, e, 0, TAU);
          }
          ctx.stroke();
        }
      },
      crown: function (r, col, s) {
        var n = Math.max(16, Math.round(TAU * r / 26)), rot = s.t * 0.5 * s.dir, i, a, rr, px, py;
        var qx = 0, qy = 0, was = false, pen = false, whole = true, vis;
        if (s.hot) circ(r, col, 26, 0.2);
        ctx.globalAlpha = RA; ctx.lineJoin = "miter"; ctx.strokeStyle = col;
        ctx.lineWidth = (s.hot ? 6 : 4) + s.pl * 3;
        // The zigzag, one run per stretch of it the frame shows.
        ctx.beginPath();
        for (i = 0; i <= n * 2; i++) {
          a = rot + (i % (n * 2)) * Math.PI / n; rr = i % 2 ? r + 11 : r - 4;
          px = C.x + Math.cos(a) * rr; py = C.y + Math.sin(a) * rr; vis = seen(px, py);
          if (i) {
            if (vis || was) {
              if (!pen) { ctx.moveTo(qx, qy); pen = true; }
              ctx.lineTo(px, py);
            } else { pen = false; whole = false; }
          }
          qx = px; qy = py; was = vis;
        }
        if (whole) ctx.closePath();
        ctx.stroke();
      },
      ribbon: function (r, col, s) {
        var N = 120, tw = s.t * 1.2 * s.dir, wide = (s.hot ? 11 : 8) + s.pl * 4, i, a, w, p;
        if (s.hot) circ(r, col, 24, 0.2);
        ctx.globalAlpha = RA; ctx.fillStyle = col;
        ctx.beginPath();
        for (i = 0; i <= N; i++) {
          a = i * TAU / N; w = 2 + wide * Math.abs(Math.cos(a * 2 + tw)); p = pt(r + w, a);
          if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
        }
        for (i = N; i >= 0; i--) {
          a = i * TAU / N; w = 2 + wide * Math.abs(Math.cos(a * 2 + tw)); p = pt(r - w, a);
          ctx.lineTo(p[0], p[1]);
        }
        ctx.closePath(); ctx.fill();
        circ(r, tone(col, 0.6), 1.5, 0.8);
      }
    };

    // A gap ring is drawn in two passes, each its design clipped to one set
    // of parts: the three dark ones (centred on `phase`) or the three bright
    // ones between them. Both stand still.
    function gapClip(ring, r, dark) {
      var gw = CONFIG.gapWidth, j, c, a0, a1;
      ctx.beginPath();
      for (j = 0; j < 3; j++) {
        c = ring.phase + j * TAU / 3;
        if (dark) { a0 = c - gw; a1 = c + gw; } else { a0 = c + gw; a1 = c + TAU / 3 - gw; }
        ctx.moveTo(C.x, C.y); ctx.arc(C.x, C.y, r + 80, a0, a1); ctx.closePath();
      }
      ctx.clip();
    }
    /* The two looks a ring body takes. Dark: no colour of its own, the
       biome's design in black between two violet edges, and a cold halo
       instead of the "hot" glow — it is never the part to tap. Bright: the
       ring's own colour, its halo when a shockwave lights it. */
    function paintDark(rr, s, draw) {
      circ(rr, "#8b5cf6", 34, 0.2);
      draw(rr, "#0b0814", s);
      circ(rr - 11, "#c4a1ff", 2.5, 1);
      circ(rr + 11, "#c4a1ff", 2.5, 1);
    }
    function paintBright(rr, col, s, pl, draw) {
      if (pl > 0) circ(rr, col, 18 + pl * 16, Math.min(0.4, pl * 0.3));
      draw(rr, col, s);
    }

    function drawRing(ring, rr, hot, now) {
      /* A ring is ALWAYS drawn in its own colour. The shockwave that lights it
         used to repaint it white, and a chain sends one out on every beat, so
         in a combo nearly every ring on screen was white and the biomes could
         not be told apart: the light is a halo in the ring's own colour. */
      var pl = ring.pulse || 0, col = ring.color, draw = DESIGN[BIO.ring] || DESIGN.tube;
      var s = { t: tAnim, hot: hot, pl: pl, dir: ring.spin < 0 ? -1 : 1 };
      RA = 1;
      ctx.save();
      ctx.lineJoin = "round";
      // Shoved back by a rewind: a halo in the rewind ring's colour and a
      // streak where it came from, for as long as the shove lasts.
      var ko = ring.kicks.length && !ring.struck ? kickAt(ring, now) : 0;
      if (ko > 1) {
        var kk = Math.min(1, ko / CONFIG.rewindPush);
        circ(rr, ring.kickCol || col, 20 + 22 * kk, 0.5 * kk);
        circ(rr - ko * 0.45, ring.kickCol || col, 3, 0.45 * kk);
      }
      if (ring.struck) {                    // scored, or spoiled: a ghost the ball still meets
        RA *= 0.35; s.hot = false; s.pl = 0;
        draw(rr, col, s);
      } else if (ring.kind === "gap") {
        ctx.save(); gapClip(ring, rr, true); paintDark(rr, s, draw); ctx.restore();
        gapClip(ring, rr, false); paintBright(rr, col, s, pl, draw);
      } else if (ring.kind === "dark") {
        paintDark(rr, s, draw);
      } else if (ring.kind === "phantom") {
        // Barely there: a faint shimmer of the ring, never lit by a shockwave
        // (its halo would give it away), never hot.
        RA = 0.12 + 0.07 * Math.sin(tAnim * 3.1 + ring.spin * 9);
        s.hot = false; s.pl = 0;
        draw(rr, col, s);
      } else if (ring.broke) {
        // Debris: the design cut into shards, fading out before the ball
        // flies through where the ring stood.
        RA = 0.4 * clamp((ring.hit - now) / CONFIG.fragileLead, 0, 1); s.hot = false; s.pl = 0;
        shardClip(ring, rr); draw(rr, tone(col, -0.3), s);
      } else {
        paintBright(rr, col, s, pl, draw);
      }
      ctx.restore();
      ctx.globalAlpha = 1; RA = 1;
      if (ring.struck) return;
      // A phantom's glyph has said its word once it has shown its face: it
      // fades out over half a beat. A fragile ring keeps its cracks whatever
      // its fate — whole up to the tap, so a ring that held still reads as
      // the fragile one it was, and on the shards as they fade, so a break
      // reads as the fragile ring breaking rather than a plain one vanishing.
      var fade = ring.shown == null ? 1 : clamp(1 - (now - ring.shown) / 0.5, 0, 1);
      if (ring.kind === "rewind") drawChevrons(ring, rr);
      else if (ring.kind === "sticky") drawGlue(ring, rr, now);
      else if (ring.kind === "phantom") drawGhosts(ring, rr, 0.45);
      else if (ring.phantom && fade > 0) drawGhosts(ring, rr, 0.45 + 0.55 * fade);
      else if (ring.kind === "fragile") {
        var ca = ring.broke ? clamp((ring.hit - now) / CONFIG.fragileLead, 0, 1) : 1;
        if (ca > 0) drawCracks(ring, rr, ca);
      }
    }

    // A broken fragile ring's shards: ten wedges with a gap between each.
    function shardClip(ring, r) {
      ctx.beginPath();
      for (var j = 0; j < 10; j++) {
        var a0 = ring.spin * 4 + j * TAU / 10 + 0.06, a1 = a0 + TAU / 10 - 0.2;
        ctx.moveTo(C.x, C.y); ctx.arc(C.x, C.y, r + 80, a0, a1); ctx.closePath();
      }
      ctx.clip();
    }

    /* Fragile: four cracks across the ring — a zigzag running through the
       band with a branch off it — the chevrons' family, white ringed in
       black, so the mark reads over every design. */
    function drawCracks(ring, rr, alpha) {
      var Z = [[-26, 0], [-14, 10], [-4, -8], [7, 9], [17, -6], [26, 4]];
      ctx.lineJoin = "miter"; ctx.lineCap = "round";
      ctx.beginPath();
      for (var j = 0; j < 4; j++) {
        var a = tAnim * ring.spin * 0.5 + j * Math.PI / 2 + Math.PI / 4;
        var ux = Math.cos(a), uy = Math.sin(a), bx = C.x + ux * rr, by = C.y + uy * rr;
        // x runs across the ring (radial), y along it (tangential).
        for (var k = 0; k < Z.length; k++) {
          var px = bx + ux * Z[k][0] - uy * Z[k][1], py = by + uy * Z[k][0] + ux * Z[k][1];
          if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.moveTo(bx - ux * 4 + uy * 8, by - uy * 4 - ux * 8);
        ctx.lineTo(bx + ux * 5 + uy * 20, by + uy * 5 - ux * 20);
      }
      ctx.globalAlpha = 0.7 * alpha; ctx.strokeStyle = "#05050e"; ctx.lineWidth = 9; ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineCap = "butt"; ctx.lineJoin = "round";
    }

    /* Phantom: four little ghosts riding the ring, upright whatever side of
       it they are on, white ringed in black with two black eyes — faint while
       the ring is, and fading out once it has shown its face. */
    function drawGhosts(ring, rr, alpha) {
      var j, a, gx, gy, w = 17, h = 20, base = tAnim * ring.spin * 0.6;
      ctx.beginPath();
      for (j = 0; j < 4; j++) {
        a = base + j * Math.PI / 2;
        gx = C.x + Math.cos(a) * rr; gy = C.y + Math.sin(a) * rr - 2 * Math.sin(tAnim * 4 + j);
        ctx.moveTo(gx - w, gy + h);
        ctx.lineTo(gx - w, gy - 2);
        ctx.arc(gx, gy - 2, w, Math.PI, 0);
        ctx.lineTo(gx + w, gy + h);
        // the hem: three scallops back to the left
        for (var k = 0; k < 3; k++) {
          var x0 = gx + w - k * (2 * w / 3);
          ctx.quadraticCurveTo(x0 - w / 3, gy + h - 11, x0 - 2 * w / 3, gy + h);
        }
        ctx.closePath();
      }
      ctx.lineJoin = "round";
      ctx.globalAlpha = 0.7 * alpha; ctx.strokeStyle = "#05050e"; ctx.lineWidth = 7; ctx.stroke();
      ctx.globalAlpha = alpha; ctx.fillStyle = "#ffffff"; ctx.fill();
      ctx.fillStyle = "#05050e"; ctx.beginPath();
      for (j = 0; j < 4; j++) {
        a = base + j * Math.PI / 2;
        gx = C.x + Math.cos(a) * rr; gy = C.y + Math.sin(a) * rr - 2 * Math.sin(tAnim * 4 + j);
        ctx.moveTo(gx - 2, gy - 4); ctx.arc(gx - 6, gy - 4, 4, 0, TAU);
        ctx.moveTo(gx + 10, gy - 4); ctx.arc(gx + 6, gy - 4, 4, 0, TAU);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Rewind: four double chevrons riding the ring, pointing OUT — the way
    // the rings behind it will be thrown.
    function drawChevrons(ring, rr) {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath();
      for (var j = 0; j < 4; j++) {
        var a = tAnim * ring.spin + j * Math.PI / 2, cx = Math.cos(a), cy = Math.sin(a);
        for (var c = 0; c < 2; c++) {
          var r0 = rr - 10 + c * 17;
          var bx = C.x + cx * r0, by = C.y + cy * r0;
          ctx.moveTo(bx - cy * 16 - cx * 6, by + cx * 16 - cy * 6);
          ctx.lineTo(bx + cx * 10, by + cy * 10);
          ctx.lineTo(bx + cy * 16 - cx * 6, by - cx * 16 - cy * 6);
        }
      }
      // A dark outline first, so the mark reads over any ring colour.
      ctx.globalAlpha = 0.7; ctx.strokeStyle = "#05050e"; ctx.lineWidth = 10; ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.stroke();
      ctx.lineCap = "butt";
    }

    /* Sticky: four double drops of glue hanging off the ring toward the
       centre — the rewind's chevrons' family, white ringed in black, so it
       reads over every design (beads in the ring's own colour vanished into a
       sprocket or a chain). Once the ring holds the ball the drops turn with
       it and stretch as the burst comes, and a circle closing on the ball
       says the beat the ball leaves on — the second tap. */
    function drawGlue(ring, rr, now) {
      var k = ring.held ? clamp(1 - (ring.hit - now) / CONFIG.stickBeats, 0, 1) : 0;
      var base = ring.held ? (ring.spinA || 0) + Math.PI / 4 : tAnim * ring.spin;
      var shake = ring.held ? Math.sin(tAnim * 50) * 3 * k : 0;
      var len = 26 + 22 * k + 3 * Math.sin(tAnim * 5), rad = 13 + 3 * k, j;
      ctx.beginPath();
      for (j = 0; j < 4; j++) {
        var a = base + j * Math.PI / 2, ux = -Math.cos(a), uy = -Math.sin(a);
        var tx = C.x + Math.cos(a) * (rr + 6 + shake), ty = C.y + Math.sin(a) * (rr + 6 + shake);
        drop(tx, ty, ux, uy, len, rad);
        var fx = tx + ux * (len + rad * 2.6), fy = ty + uy * (len + rad * 2.6);
        ctx.moveTo(fx + rad * 0.55, fy);
        ctx.arc(fx, fy, rad * 0.55, 0, TAU);
      }
      ctx.lineJoin = "round";
      ctx.globalAlpha = 0.75; ctx.strokeStyle = "#05050e"; ctx.lineWidth = 8; ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = "#ffffff"; ctx.fill();
      if (ring.held) {
        ctx.globalAlpha = 0.35 + 0.55 * k; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, CONFIG.ballR + 6 + 110 * (1 - k), 0, TAU); ctx.stroke();
      }
      if (ring.held && k > 0.5) {
        ctx.globalAlpha = (k - 0.5) * 1.2 * (0.5 + 0.5 * Beat.pulse(1));
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // One drop: its tip at (tx, ty) on the ring, its round end `len` toward
    // the centre along (ux, uy), `rad` wide.
    function drop(tx, ty, ux, uy, len, rad) {
      var px = -uy, py = ux, bx = tx + ux * len, by = ty + uy * len, pa = Math.atan2(py, px);
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + ux * len * 0.5 + px * rad * 0.9, ty + uy * len * 0.5 + py * rad * 0.9,
                           bx + px * rad, by + py * rad);
      ctx.arc(bx, by, rad, pa, pa - Math.PI, true);
      ctx.quadraticCurveTo(tx + ux * len * 0.5 - px * rad * 0.9, ty + uy * len * 0.5 - py * rad * 0.9, tx, ty);
      ctx.closePath();
    }

    function drawBall(bc, beat) {
      var x = ball.x, y = ball.y, look = BIO.look;
      var br = CONFIG.ballR * (1 + ballPop * 0.5 + beat * beat * 0.10);
      var halo = br * (1.7 + ballPop * 0.6 + beat * beat * 0.25);
      var ha = 0.3 + hitFx * 0.4 + beat * beat * 0.12;
      if (look === "amber") {
        // A drop of honey: a dark rim and a highlight off-centre.
        ctx.globalAlpha = ha * 0.8; ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, br, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#5a2600"; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = "#fff6d8";
        ctx.beginPath(); ctx.arc(x - br * 0.35, y - br * 0.38, br * (0.26 + ballPop * 0.1), 0, Math.PI * 2); ctx.fill();
      } else if (look === "eclipse") {
        // A moon: a corona ring, the disc, and its shadow carved out of it.
        ctx.globalAlpha = ha; ctx.strokeStyle = bc; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, halo * 0.85, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = ha * 0.5; ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = "#f5f6ff";
        ctx.beginPath(); ctx.arc(x, y, br, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.clip();
        ctx.fillStyle = "#0b0918"; ctx.globalAlpha = 0.85 - ballPop * 0.5;
        ctx.beginPath(); ctx.arc(x + br * 0.45, y - br * 0.3, br * 0.92, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1; ctx.strokeStyle = bc; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, br, 0, Math.PI * 2); ctx.stroke();
      } else if (look === "glacier") {
        // A turning hexagonal crystal, its facets lit from the centre.
        ctx.globalAlpha = ha * 0.7; ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
        var rot = tAnim * 1.2, j, hr = br * 1.12;
        ctx.globalAlpha = 1; ctx.fillStyle = bc;
        ctx.beginPath();
        for (j = 0; j < 6; j++) {
          var a = rot + j * Math.PI / 3;
          if (j) ctx.lineTo(x + Math.cos(a) * hr, y + Math.sin(a) * hr);
          else ctx.moveTo(x + Math.cos(a) * hr, y + Math.sin(a) * hr);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
        ctx.stroke();
        ctx.beginPath();
        for (j = 0; j < 6; j += 2) {
          var b = rot + j * Math.PI / 3;
          ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * hr, y + Math.sin(b) * hr);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
      } else if (look === "nova") {
        // A star: eight turning spikes around a white-hot core.
        ctx.globalAlpha = ha * 0.8; ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
        var spin = tAnim * 1.8, k;
        ctx.globalAlpha = 1; ctx.beginPath();
        for (k = 0; k < 16; k++) {
          var sa = spin + k * Math.PI / 8, sr = k % 2 ? br * 0.85 : br * (1.7 + beat * 0.3);
          if (k) ctx.lineTo(x + Math.cos(sa) * sr, y + Math.sin(sa) * sr);
          else ctx.moveTo(x + Math.cos(sa) * sr, y + Math.sin(sa) * sr);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, br * (0.62 + ballPop * 0.25), 0, Math.PI * 2); ctx.fill();
      } else {
        // NEON: cheap "glow" from concentric circles — halo, body, core.
        ctx.globalAlpha = ha; ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(x, y, halo, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, br * (0.5 + ballPop * 0.25), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // The clock hitting zero does not end the run: the last rings are being
    // counted down (planAhead, THE FINALE) and the ball then finds its way out
    // (addExit).
    function onTimeUp() {}

    function end() {
      if (over) return;
      over = true;
      // Stars by absolute score: 0 | 1–2999 | 3000–5999 | 6000+.
      var stars = score <= 0 ? 0 : score < 3000 ? 1 : score < 6000 ? 2 : 3;
      var perfect = !END && maxScore > 0 && score >= maxScore;   // matched flawless play
      endRound({
        title: perfect ? Lang.t("Perfect") : CONFIG.copy.gameOver,
        variant: perfect ? "perfect" : "",
        score: score,
        stars: stars,
        rows: [
          { label: "Perfect",   value: stats.perfect, grade: "gold" },
          { label: "Good",      value: stats.good,    grade: "good" },
          // the endless run ends on its one miss, so the row counts what it got past instead
          END ? { label: "Rings", value: stats.perfect + stats.good + stats.ok + stats.close, grade: "accent" }
              : { label: "Miss", value: stats.miss, grade: "bad" },
          { label: "Max combo", value: bestCombo,     grade: "accent" }
        ],
        track: { score: score, bestCombo: bestCombo, stars: stars, perfect: perfect, stats: stats }
      });
    }

    /* --- THE LEVEL LAYER (web target) ------------------------------------
       `applyLevel(d)` is called after the manifest's knobs are lerped and
       BEFORE reset(): it picks the biome off the LEVEL NUMBER (the two roads
       out of a fork are the same world) and the rule that arrives with it.
       Inside a biome the rule grows from `ruleRate[0]` to `ruleRate[1]` over
       its six levels, and a second rule joins on the step its `teach` names
       (ECLIPSE's phantom, GLACIER's fragile ring, from the fourth level). NOVA
       deals the six again, two at a time on its first two levels, four on the
       next two and all six on the last two — in the order the climb taught
       them. `null` is the playable and a free round: NEON, no rule, the game
       as it always was — and the endless run, which is its own thing
       (startEndless). */
    function applyLevel(d) {
      var n = CONFIG.level | 0, i, from = CONFIG.biomeFrom;
      BIO = CONFIG.biomes[0]; RULES = []; RATE = 0;
      SEC = null; FULL = false; END = null;
      if (isEndless()) return startEndless();
      // A free round: NEON's whole track, no rule.
      if (!n || d == null) { if (BEDS) bedFor(0, 5); return; }
      for (i = 0; i < from.length; i++) if (n >= from[i]) BIO = CONFIG.biomes[i];
      var step = clamp(n - from[CONFIG.biomes.indexOf(BIO)], 0, 5), k = step / 5;
      RULES = [];
      for (i = 0; i < BIO.rules.length; i++) if (step >= (BIO.teach ? BIO.teach[i] : 0)) RULES.push(BIO.rules[i]);
      RATE = CONFIG.ruleRate[0] + (CONFIG.ruleRate[1] - CONFIG.ruleRate[0]) * k;
      if (BEDS) bedFor(CONFIG.biomes.indexOf(BIO), step);
    }

    /* THE ENDLESS RUN (CONFIG.endlessRun). One biome is drawn at random per
       launch and the run wears all of it: its ground, its ring design, its
       palette and — through `bedFor` — its whole track with its own tempo and
       grid, exactly as the biome's sixth level does. Every kind of ring of
       every biome is dealt, by the same phrase generator as Nova's last
       levels. The track wraps on its bar by itself (`beats` in the section),
       so the run is as long as the player holds on; the motor is given a day
       as its clock (`CONFIG.endless.seconds`, a lerped knob the next level's
       tune puts back) so that Round.elapsed() keeps counting and nothing ever
       times out. */
    function startEndless() {
      var E = CONFIG.endless, b = Rand.int(0, CONFIG.biomes.length - 1), i, j, r;
      BIO = CONFIG.biomes[b];
      for (i = 0; i < CONFIG.biomes.length; i++) {
        for (j = 0; j < CONFIG.biomes[i].rules.length; j++) {
          r = CONFIG.biomes[i].rules[j];
          if (RULES.indexOf(r) < 0) RULES.push(r);
        }
      }
      END = { ramp: E.ramp, tb: 0, gap: 0,
              tb0: tuneAt("travelBeats", E.from), tb1: tuneAt("travelBeatsEnd", 1),
              g0: tuneAt("gapChance", E.from), g1: tuneAt("gapChanceEnd", 1) };
      endCurve(0);
      if (BEDS) bedFor(b, CONFIG.beds[b].stages.length);
      CONFIG.gameSeconds = E.seconds;
    }
    // A level knob of the manifest's `web.levels.tune` at `d` of the climb, or the game's own base value.
    function tuneAt(path, d) {
      var t = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.tune, r = t && t[path];
      return r ? r[0] + (r[1] - r[0]) * d : CONFIG[path];
    }
    /* The endless run's difficulty `e` seconds in: from the middle of the
       climb to the end of level 30 over `ramp`, then `over` minutes of creep
       beyond it. Scalars only, written once a frame. */
    function endCurve(e) {
      var E = CONFIG.endless, u = clamp(e / END.ramp, 0, 1), over = Math.max(0, e - END.ramp) / 60;
      END.tb = Math.max(E.travelFloor, END.tb0 + (END.tb1 - END.tb0) * u - E.travelCreep * over);
      END.gap = Math.min(E.gapCap, END.g0 + (END.g1 - END.g0) * u + E.gapCreep * over);
      RATE = Math.min(E.rateCap, CONFIG.ruleRate[1] + E.rateCreep * over);
    }

    /* The level's stretch of its biome's track, or the whole track on the
       biome's last level — whose round is then as long as the song. The tempo
       goes into CONFIG.music.bpm because Beat reads it when the round starts
       (before reset), and the track is decoded now, while the level card is
       up, so the round does not open on a decode. `top` has the motor play
       the stretch from its first bar on every round: the level again, from
       the leave card or the end screen, is the same section, and a bed left
       running would put the round anywhere inside it. */
    function bedFor(b, step) {
      var bed = CONFIG.beds[b], per = 60 / bed.bpm, st = bed.stages[step];
      FULL = !st;
      if (FULL) {
        SEC = { track: bed.track, bpm: bed.bpm, beatOffset: bed.beatOffset, seam: 2 * per, top: true,
                beats: Math.floor((bed.end - bed.beatOffset) / per) };
        CONFIG.gameSeconds = fullSeconds(bed);
      } else {
        var beats = st[1] * 4;
        SEC = { track: bed.track, bpm: bed.bpm, beatOffset: bed.beatOffset, beats: beats, seam: 2 * per,
                top: true,
                from: bed.beatOffset + (st[0] - 1) * 4 * per,
                length: beats * per + CONFIG.stageFade, fade: CONFIG.stageFade };
      }
      CONFIG.music.bpm = bed.bpm;
      Music.preload(bed.track);
    }
    /* A whole-track round: the clock starts once the lead-in is over (the bed's
       first beat, then `leadInBeats` and the beat they wait on) and the
       ball takes up to ~1.4 s to leave the frame after it, so the round's own seconds are the
       song minus both — and it ends as the music does. */
    function fullSeconds(bed) {
      var per = 60 / bed.bpm;
      return Math.floor(bed.end - bed.beatOffset - (CONFIG.leadInBeats + 1) * per - 1.4);
    }
    /* The whole-track level is three times longer than the levels around it,
       so the objective the manifest lerps is scaled to its length; the map
       asks for any level's goal, not only the one being played, so the level
       layer's own curve is redone here (docs/LEVELS.md, `levelGoal`). */
    function levelGoal(n) {
      var lv = CONFIG.web && CONFIG.web.levels, i, from = CONFIG.biomeFrom;
      if (!BEDS || !lv || !n) return null;
      for (i = from.length - 1; i >= 0 && n < from[i]; i--) {}
      if (i < 0 || n - from[i] !== 5) return null;
      var d = Math.pow((n - 1) / 29, 0.9), o = lv.objective, step = o.step || 1;
      var t = lv.tune && lv.tune.gameSeconds, secs = t ? t[0] + (t[1] - t[0]) * d : CONFIG.gameSeconds;
      var base = o.from + (o.to - o.from) * d;
      return { goal: Math.round(base * fullSeconds(CONFIG.beds[i]) / secs / step) * step };
    }

    /* --- the guide: every rule, as pages (packages/webshell/guide.js) -----
       Every page SHOWS before it tells, and what it shows is drawn by the
       round's own renderers — drawRing, drawBall, the biome's
       kaleidoscope — with the motor's `ctx` lent to a canvas of the page's
       own for the length of the call, so a ring read in the guide is the
       ring that closes in. The scene those renderers read (the arena's
       centre, the biome, the ball, the animation clock) is set for the
       call and put back after it: the guide can open over a round, and
       before any round at all, when none of it is set yet. A page's level
       is the one the climb first deals the idea on (applyLevel), locked
       until the board opens it. */
    var GW = { neon: 0, amber: 1, eclipse: 2, glacier: 3, nova: 4 };
    function scenePic(W, H, bio, fn) {
      var cv = document.createElement("canvas"), k = view.dpr || 1;
      var keep = { ctx: ctx, C: C, BIO: BIO, t: tAnim, ball: ball, pop: ballPop, fx: hitFx };
      cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx = cv.getContext("2d"); ctx.scale(k, k);
      BIO = bio; tAnim = 1.3; ballPop = 0; hitFx = 0; RA = 1;
      try {
        // the biome's own ground, as a tile with rounded corners
        var g = bio.ground, bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
        bg.addColorStop(0, g.base[0]); bg.addColorStop(1, g.base[1]);
        ctx.fillStyle = bg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(0, 0, W, H, 18); else ctx.rect(0, 0, W, H);
        ctx.fill(); ctx.clip();
        fn(W, H);
      } finally {
        ctx = keep.ctx; C = keep.C; BIO = keep.BIO; tAnim = keep.t; ball = keep.ball;
        ballPop = keep.pop; hitFx = keep.fx; RA = 1;
      }
      return cv;
    }
    /* One ring of `o.kind` centred on (x, y), radius r, drawn as the round
       draws it — and the ball on its rim at angle `at` (down by default),
       its edge on the ring like a landing; `through` puts the ball ON the
       line instead (a broken fragile ring, flown across). */
    function picRing(x, y, r, o) {
      o = o || {};
      C = { x: x, y: y };
      var ring = { kind: o.kind || "", color: o.color || BIO.rings[o.c || 0], pulse: o.pulse || 0,
                   struck: false, kicks: [], spin: o.spin == null ? 0.35 : o.spin, hit: 2,
                   phase: o.phase, broke: o.broke, phantom: o.phantom, shown: o.shown };
      drawRing(ring, r, !!o.hot, 0);
      if (o.ball === false) return;
      var a = o.at == null ? Math.PI / 2 : o.at, d = o.through ? r : r - CONFIG.ballR;
      ball = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: 0, vy: 0 };
      drawBall(o.ballCol || BIO.balls[2], 0.4);
    }
    function ringPic(bio, specs) {
      var n = specs.length, r = n === 1 ? 128 : n === 2 ? 108 : 70;
      var cell = n === 1 ? 340 : n === 2 ? 250 : 170, W = cell * n, H = n === 3 ? 190 : r * 2 + 50;
      return scenePic(W, H, CONFIG.biomes[bio], function () {
        for (var i = 0; i < n; i++) picRing(cell * (i + 0.5), H / 2, r, specs[i]);
      });
    }
    // The four grades as four rings closing on one ball: the closer the
    // ring when the tap comes, the better the grade (TIERS, tightest first).
    function timingPic() {
      return scenePic(480, 200, CONFIG.biomes[0], function (W) {
        var R0 = 300, by = 96, i;
        C = { x: W / 2, y: by - (R0 - CONFIG.ballR) };
        for (i = TIERS.length - 1; i >= 0; i--) {
          if (!i) circ(R0, TIERS[i].color, 22, 0.22);
          circ(R0 + i * 21, TIERS[i].color, 8);
        }
        ball = { x: W / 2, y: by, vx: 0, vy: 0 };
        drawBall(BIO.balls[0], 0.4);
      });
    }
    // The ball's colour as the combo climbs (BIO.balls, ballColor).
    function comboPic() {
      var bio = CONFIG.biomes[0], n = bio.balls.length;
      return scenePic(n * 70 + 30, 120, bio, function () {
        for (var i = 0; i < n; i++) {
          ball = { x: 50 + i * 70, y: 60, vx: 0, vy: 0 };
          hitFx = i / (n - 1) * 0.6;
          drawBall(bio.balls[i], 0.2 + i * 0.1);
        }
      });
    }
    // The way out: the last arc, through the floor of the bowl where no ring
    // is waiting, and the ball on its way off the picture.
    function endPic() {
      return scenePic(320, 300, CONFIG.biomes[0], function (W, H) {
        var cx = W / 2, cy = 112, R = 104, col = BIO.balls[2], i;
        // the countdown's last figure, lying in the bowl
        ctx.font = cfont(150); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fillText("1", cx, cy + 6);
        // where a ring would have stood: the rim, dashed
        ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 4;
        for (i = 0; i < 28; i++) {
          ctx.beginPath(); ctx.arc(cx, cy, R, i / 28 * Math.PI * 2, (i + 0.55) / 28 * Math.PI * 2); ctx.stroke();
        }
        // the ball's last arc and its fall
        ctx.strokeStyle = col; ctx.lineWidth = CONFIG.ballR * 0.5; ctx.lineCap = "round"; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(cx - 84, cy - 30);
        ctx.quadraticCurveTo(cx - 10, cy - 96, cx + 34, H - 62);
        ctx.stroke(); ctx.globalAlpha = 1;
        ball = { x: cx + 36, y: H - 44, vx: 0, vy: 0 };
        drawBall(col, 0.3);
      });
    }
    // A whole song of rings closing in, one ring a beat.
    function chartPic(hot) {
      return scenePic(500, 300, CONFIG.biomes[0], function (W, H) {
        var x = W / 2, y = H / 2, n = hot ? 3 : 7, i;
        for (i = n - 1; i >= 1; i--) picRing(x, y, 110 + i * 46, { c: i, ball: false, spin: 0.2 * i });
        picRing(x, y, 110, { hot: hot, c: 0, ballCol: BIO.balls[1] });
      });
    }
    function starsPic() {
      var src = CONFIG.shellArt && CONFIG.shellArt.star;
      if (!src) return null;
      var box = document.createElement("div"), i, im;
      box.className = "cr-gstars";
      for (i = 0; i < 3; i++) { im = document.createElement("img"); im.alt = ""; im.src = src; box.appendChild(im); }
      return box;
    }
    function times(m) {
      var s = "×" + m;
      return Lang.code && Lang.code() === "fr" ? s.replace(".", ",") : s;
    }
    var guide = {
      chapters: function () {
        var faults = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.faults;
        var fMax = faults ? Math.max(faults.from, faults.to) : 3, fMin = faults ? Math.min(faults.from, faults.to) : 2;
        var tierRows = [], i;
        for (i = 0; i < TIERS.length; i++) tierRows.push([Lang.t(TIERS[i].name), times(TIERS[i].mult), TIERS[i].color]);
        var GOLD = TIERS[0].color, RED = "#ff6b6b", RIDE = CONFIG.stickBeats;
        return [
          { key: "basics", label: Lang.t("The basics"), pages: [
            { id: "tap", title: Lang.t("Tap on the beat"), pic: function () { return chartPic(true); }, text: Lang.t("Tap the instant the ball touches a ring. The ring glows while your tap can count.\n\nA long flight leaves an empty beat. Tapping on it counts as a miss.") },
            { id: "timing", title: Lang.t("Timing"), pic: timingPic, rows: tierRows, text: Lang.t("Tapping off the beat or making a mistake breaks your combo, but costs no extra points.") },
            { id: "combo", title: Lang.t("Combo and mega bonus"), pic: comboPic,
              rows: [[Lang.t("Every {n} hits in a row").replace("{n}", CONFIG.chainEvery), Lang.t("+20 × combo"), GOLD]],
              text: Lang.t("The combo multiplies every successful hit.\n\nThe combo counter at the top of the screen grows with each success. A single miss can shatter it.") },
            { id: "end", title: Lang.t("The end of the round"), pic: endPic, text: Lang.t("The last ten rings are counted down, announcing the end of the level.\n\nAfter the last ring, the ball inevitably ends up falling off the screen.") },
            { id: "clean", title: Lang.t("The third star"), pic: starsPic, text: Lang.t("Each stage asks for a score. The third star also limits your misses.\n\nA bad tap, a dark ring tapped or a ring let by is a miss.").replace("{a}", fMax).replace("{b}", fMin) },
            { id: "full", title: Lang.t("Full track"), lv: 6, pic: function () { return chartPic(false); }, text: Lang.t("The last stage of each world lasts its whole track, and asks for a bigger score.") }
          ] },
          { key: "neon", label: Lang.t("Neon"), pages: [
            { id: "rewind", title: Lang.t("Rewind ring"), lv: 1, pic: function () {
                return ringPic(GW.neon, [{ kind: "rewind" }, { c: 1, ball: false }]);
              }, text: Lang.t("Tap a 'rewind' ring like any other ring. Every ring behind it is pushed back out.\n\nRewind rings rush back in time for their beat. Trust the music, not your eyes.") }
          ] },
          { key: "amber", label: Lang.t("Amber"), pages: [
            { id: "sticky", title: Lang.t("Sticky ring"), lv: 7, pic: function () { return ringPic(GW.amber, [{ kind: "sticky" }]); },
              rows: [[Lang.t("The ball lands"), Lang.t("Tap")],
                     [Lang.t("{n} beats later, the ring bursts").replace("{n}", RIDE), Lang.t("Tap")]],
              text: Lang.t("The ball sticks to a sticky ring and rides the rim, then the ring bursts.") }
          ] },
          { key: "eclipse", label: Lang.t("Eclipse"), pages: [
            { id: "dark", title: Lang.t("Dark ring"), lv: 13, pic: function () { return ringPic(GW.eclipse, [{ kind: "dark" }]); },
              rows: [[Lang.t("Left alone"), Lang.t("Perfect"), GOLD], [Lang.t("Tapped"), Lang.t("Miss"), RED]],
              text: Lang.t("Don't tap a dark ring. The ball bounces off it on its own.") },
            { id: "phantom", title: Lang.t("Phantom ring"), lv: 16, pic: function () {
                return ringPic(GW.eclipse, [{ kind: "phantom" }, { phantom: true, shown: 0 }, { kind: "dark", phantom: true, shown: 0 }]);
              },
              rows: [[Lang.t("Shows bright"), Lang.t("Tap")], [Lang.t("Shows dark"), Lang.t("Leave it")]],
              text: Lang.t("A phantom ring is barely visible as it closes in. It shows its true colour one beat before the ball.") }
          ] },
          { key: "glacier", label: Lang.t("Glacier"), pages: [
            { id: "gap", title: Lang.t("Mixed ring"), lv: 19, pic: function () {
                return ringPic(GW.glacier, [{ kind: "gap", phase: Math.PI / 2 + Math.PI / 3 }, { kind: "gap", phase: Math.PI / 2 }]);
              },
              rows: [[Lang.t("Bright part"), Lang.t("Tap")], [Lang.t("Dark part"), Lang.t("Leave it")], [Lang.t("On a seam"), Lang.t("Either")]],
              text: Lang.t("A mixed ring meets the ball in mid-flight. What counts is the part the ball touches.") },
            { id: "fragile", title: Lang.t("Fragile ring"), lv: 22, pic: function () {
                return ringPic(GW.glacier, [{ kind: "fragile" }, { kind: "fragile", broke: true, through: true }]);
              },
              rows: [[Lang.t("Holds"), Lang.t("Tap")], [Lang.t("Shatters"), Lang.t("Leave it")]],
              text: Lang.t("A fragile ring is cracked. Two beats before the ball arrives, it either shatters or holds.") }
          ] }
        ];
      }
    };

    /* The three-star finish: the web shell has already played the slow
       motion, and the round ends through the game's own result so the end
       screen keeps these stat rows. Ignored by the playable, which has no
       levels — see docs/LEVELS.md. */
    /* The bench's handle (`?bench=1` only): what a pilot needs to play the
       chart — is a ring asking for a tap right now — and the round's state to
       read. Inert otherwise. */
    if (/[?&]bench=1/.test(location.search)) {
      window.__CR = {
        s: function () {
          return { combo: combo, best: bestCombo, score: score, miss: stats.miss, held: held, leaving: leaving,
                   over: over, rings: rings.length, segs: segs.length, tier: cnt.tier, left: Round.left(), finale: finale ? finale.n : -1,
                   ball: { x: ball.x, y: ball.y }, view: { w: view.w, h: view.h } };
        },
        // the ring due within `win` beats that wants a tap, if any
        due: function (win) {
          var now = Beat.beats();
          for (var i = 0; i < rings.length; i++) {
            var r = rings[i];
            if (!r.struck && !r.done && !noTap(r) && Math.abs(r.hit - now) <= (win || 0.06)) return true;
          }
          return false;
        }
      };
    }

    /* THE FIRST TAPS, coached on the very first launch (the web shell's
       Coach): three taps, each on the beat, at the point where the ball will
       meet the next ring that wants a tap. The hand shows while that ring is
       under two beats from landing, and the instant it lands the world AND
       the music stop dead (`freeze: "music"`: the bed's clock stops with it,
       so nothing drifts) until the player taps — a tap that is then right on
       the beat. Each ring is its own lesson; a step is done once that many
       rings have been hit. */
    var coachHits = 0;
    function nextTap() {
      var now = Beat.beats(), best = null;
      for (var i = 0; i < rings.length; i++) {
        var r = rings[i];
        if (r.struck || r.done || noTap(r) || r.hit < now - 0.15) continue;
        if (!best || r.hit < best.hit) best = r;
      }
      return best;
    }
    function coachTap(k) {
      return {
        when: function () {
          var r = nextTap();
          return !held && !over && !!r && r.hit - Beat.beats() <= 2;
        },
        at: function () {
          var r = nextTap();
          if (r) {
            for (var i = 0; i < segs.length; i++) {
              if (Math.abs(segs[i].b1 - r.hit) < 1e-6) return { x: segs[i].x1, y: segs[i].y1 };
            }
          }
          return { x: ball.x, y: ball.y };
        },
        freeze: function () {
          var r = nextTap();
          return !!r && Beat.beats() >= r.hit - 0.02 ? "music" : false;
        },
        done: function () { return coachHits >= k; }
      };
    }
    function coach() { return [coachTap(1), coachTap(2), coachTap(3)]; }

    return { reset: reset, onDown: onDown, update: update, render: render,
             onTimeUp: onTimeUp, onResize: onResize, applyLevel: applyLevel,
             levelWon: end, levelGoal: levelGoal, guide: guide, coach: coach,
             /* The third star is a clean chart: every miss counts against the
                allowance of `web.levels.faults` — a bad tap, a ring tapped
                that wanted to be left alone, a ring let by. */
             levelFaults: function () { return stats.miss; },
             /* The third star is a BEAT, not the end of the round, on every
                level: a round is a stretch of music, and a player good
                enough to max it in ten seconds was being sent to the end
                screen before the track had even got going. */
             levelMaxed: function () { return true; } };
  })();

