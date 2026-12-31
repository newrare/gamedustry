  /* ===================================================================
     1. CONFIG — the knobs a new game changes first.
     =================================================================== */
  var CONFIG = {
    title:   "Triverse",
    /* One sentence, and nothing else: the demo caption is dropped in the SKIN
       because the stage below already plays the two right hops and the left. */
    tagline: "<b class=\"w-swipe\">Swipe</b> to jump from <b class=\"w-path\">path</b> to <b class=\"w-path\">path</b>",
    gameSeconds: 0,                  // endless: the run ends when the lives do

    // Store links used by every CTA. The right one is picked at runtime from the
    // user agent. Until this game has a real listing all three point at the
    // newrare site, where the game can actually be played — never leave a
    // placeholder store URL here, it ships as a 404 on the device.
    storeUrl: {
      ios:     "https://newrare.app/#playables",
      android: "https://newrare.app/#playables",
      fallback:"https://newrare.app/#playables"
    },

    // Design resolution — all game logic and all DOM overlays use these units.
    designWidth: 720,
    designHeight: 1280,
    bg: "#04050f",

    layout: { hudHeight: 150, ctaHeight: 112, sideMargin: 30 },

    // The mechanic is a lateral flick, so the intro shows the swipe demo.
    intro: { logo: "logo", demo: "swipe", caption: "",
             // on a desk: the arrows (shell.js, Demo)
             desk: [{ keys: ["left", "right"], does: "Change path" },
                    { keys: ["up"], does: "Jump" }] },

    // Desktop: SPACE starts and replays, and the LEFT/RIGHT arrows (or A/D)
    // fire the lateral flick — the engine synthesizes the whole gesture, so the
    // swipe handlers below are the only input code this game owns.
    keyboard: true,
    swipeUp: true,                   // UP (or W) is the jump: an upward flick, like a finger's

    // Endless run: the lives pill replaces the clock in the right HUD slot.
    hud: { score: true, timer: false },

    /* The twenty stickers are the album's, and no first screen shows them:
       the loading screen does not wait on them, they are fetched right after
       it (engine.js, preloadImages — half of what the web build preloads). */
    artLate: /^sticker\d+$/,

    /* The bed. The web build ships the whole track (web.music) and each biome
       loops its own window of it (CONFIG.biomes[].music); the menus get the
       track's opening, slowed and halved so it reads as OTHER music rather
       than the round's played quietly. Cut on the track's own phrase seams
       (123.5 BPM, eight bars = 15.55 s, measured — docs/MUSIC.md). */
    /* `seam`: every window loops on the bar, two beats of crossfade ending on
       its downbeat (docs/MUSIC.md, The seam); `cut`: the playable's window,
       one seam of pre-roll into its embedded cut. */
    music: { volume: 0.12, fade: 1.6, seam: 0.97,
             cut: { from: 0.97, length: 29.188 },
             menu: { from: 1.5, length: 31.142, rate: 0.85, gain: 0.5 } },

    // All user-facing copy in one place.
    copy: {
      start:      "Tap to play",
      ctaBar:     "Install now",
      ctaEnd:     "Play the full game",
      replay:     "Run it again",
      scoreLabel: "Score",
      timeLabel:  "Time",
      endScore:   "Final score",
      gameOver:   "Crashed!",
      timeUp:     "Time's up!"
    },

    /* ---- TRIVERSE tunables ------------------------------------------------
       Everything below is read by the Game module (section 6). Distances are
       in PROGRESS pixels — the world coordinate the camera scrolls along.   */
    play: {

      /* SPEED. A run lasts twenty to forty seconds, so the ramp has to be over
         inside that: a slope tuned for a minute-long game just reads as a slow
         game. `speedMin` is set by how long a hazard stays readable — the arrow
         sees ~1000 design px of rope above it, which is 1.9s of warning at the
         opening speed and just under 1s flat out. */
      speedMin: 540,          // scroll speed at the first frame (px/s)
      speedMax: 1040,         // ...and once the ramp is over
      ramp:     18,           // seconds to reach top speed (danger ramps on distance)

      ahead:    1250,         // progress generated ahead of the camera
      edge:     84,           // keep the outer columns this far inside Layout
      dot:      27,           // rope dot spacing on a straight segment
      loopR:    88,           // radius of a loop segment
      loopClear: 76,          // room a loop lobe leaves between its far side and
                              // the rope it bulges towards
      sway:     26,           // how far the whole three-column grid may drift
                              // sideways, band to band (the gap never changes)
      calmP:    900,          // progress of plain rails and ribbons at the start
                              // of a run, before the figures kick in
      anchorUp: 170,          // the arrow's line, above Layout.bottom

      switchTime: 0.13,       // seconds of the lateral hop
      switchLock: 0.07,       // ...and the cooldown after it
      swipeMin:   26,         // design px of travel that count as a swipe

      pxPerM:   42,           // progress pixels per displayed metre
      mileStep: 240,          // metres between milestone glows

      lives:    3,
      invTime:  1.15,         // invulnerability after a crash
      multTime: 10,           // seconds of the x2 pickup

      // Difficulty is read off the DISTANCE travelled — the number the player
      // watches climb — and drives the mines: how often, how close together,
      // and how often they come two abreast. The gaps are PROGRESS, so they buy
      // less and less time as the scroll speeds up: they are set from the second
      // the player gets, not from the pixel count.
      diffFull:  560,         // metres to full difficulty
      hazardMin: 0.34,        // share of spawn slots that are hazards, at the
      hazardMax: 0.70,        // start of the run / at full difficulty
      gapFar:    420,         // progress between two hazards at the start...
      gapNear:   300,         // ...and at full difficulty, all ropes together:
                              // there is always a way through
      pairFrom:  0.16,        // difficulty at which mine pairs start showing up
      pairMax:   0.42,        // ...and their share of hazard slots at the top
      pairEvery: 2600,        // progress: never go longer than this without one
      pairAfter: 1.7,         // the calm after a pair, as a multiple of the gap
      hazardClear: 130,       // progress window a hazard keeps clear of a crossing
      hazardApart: 118,       // ...and the x distance that counts as "not crossing"
      /* The LEAD: no two ropes may cross in the stretch the player reads a
         hazard over. An input given while two ropes are still trading places
         lands on whichever is nearest at that instant — the right gesture on
         the wrong rope. So every hazard keeps this much calm IN FRONT of it:
         `leadTime` seconds of scroll at today's speed, never under `leadMin`. */
      leadTime:  0.5,
      leadMin:   280,

      /* THE JUMP — a flick up, or a tap on the arrow. It is measured in
         PROGRESS, not seconds, so it clears the same stretch at any speed:
         the longest hole plus a margin. */
      jumpLen:   380,         // progress covered in the air
      jumpLift:  34,          // design px the arrow rises at the top of the arc
      tapJump:   64,          // a tap this close to the arrow is a jump, not a hop
      coyote:    0.1,         // seconds over a hole before the fall: a late jump or hop still saves it
      fallTime:  0.75,        // the fall, before the arrow is set back on a rope

      // the bonuses' durations
      magnetTime: 6,
      ghostTime:  5
    },

    /* ---- the five biomes (web target) --------------------------------------
       The climb is cut into five stretches of six levels, and each is its own
       place: three rope colours, a ground and its particles, an arrow, and the
       one RULE the stretch teaches. The first is the game as it always was —
       the playable, a free round and the endless run all ride it.
       Chosen in lab/triverse-biomes.html, whose checker holds each palette to
       what the round needs read: the three ropes never pass for one another
       (the gates and the braids depend on it), each stands clear of its
       ground, and none wears a hazard's red or violet or the mega gem's gold.
       The grounds differ in HUE, not only in light — blue, green, slate, a
       violet dusk, a burnt brown — and the triads never repeat.
         ground   radial gradient, centre -> mid -> edge
         glow     [colour, strength] rising from the bottom edge, or null
         sky      the particle field: stars, shards, rain, comets, embers
         dot      the rope's dot: "dot" or "ring" (one sprite per colour)
         arrow    chevron, trident, dart, jet, prow
         figures  extra weights for the band generator, added to the shared
                  catalogue: the figures this stretch leans on
         rules    what the stretch adds to mines and voids: pad (a springboard
                  that throws the arrow onto the next rope), laser (a beam across
                  the three ropes, jumped), blink (a mine that sleeps and
                  wakes), break (a hole in a rope, jumped or fallen into),
                  comet (a hazard sliding down a rope), pendulum (a mine
                  swinging between two ropes), elec (one rope at a time
                  sparks, then goes live for two seconds)
         bonus    the pickups the stretch deals — each biome adds one         */
    biomes: [
      { key: "neon", name: "Neon", music: { from: 17.05, length: 29.188 },   // A: the first full groove
        ropes: ["#3ce0ff", "#ff5ad4", "#a6ff3d"],
        ground: ["#141a44", "#080b22", "#03040c"], glow: null, sky: "stars", tint: "#ffffff",
        dot: "dot", arrow: "chevron", figures: [], rules: ["pad"],
        bonus: ["x2", "shield", "magnet"] },
      { key: "prism", name: "Prism", music: { from: 48.16, length: 23.297 },  // B: the louder stretch, up to the break
        ropes: ["#5a8cff", "#ff6fd8", "#f4fbff"],
        ground: ["#0b3a1a", "#05200e", "#020a05"], glow: null, sky: "shards", tint: "#d8fff0",
        dot: "ring", arrow: "trident",
        figures: ["breath", "breath", "funnel", "ribbon", "plait", "shift"], rules: ["laser", "blink"],
        bonus: ["x2", "shield", "magnet", "ghost"] },
      { key: "storm", name: "Storm", music: { from: 74.89, length: 31.026 },  // the breakdown and its build: the lull before the rain
        ropes: ["#4dffc3", "#8c9bff", "#ff4fe8"],
        ground: ["#2a3442", "#121820", "#06080c"], glow: null, sky: "rain", tint: "#cfe3ff",
        dot: "dot", arrow: "dart",
        figures: ["coil", "coil", "zigzag", "zigzag", "pulse", "jog", "funnel"], rules: ["break"],
        bonus: ["x2", "shield", "magnet", "ghost", "slow"] },
      { key: "comets", name: "Comets", music: { from: 108.43, length: 31.026 }, // the drop out of the build, then its softer half
        ropes: ["#5ab4ff", "#ff8ae8", "#7dff8a"],
        ground: ["#1f1a2e", "#110e1c", "#05040a"], glow: ["#ff9d7a", 0.24], sky: "comets", tint: "#e8eeff",
        dot: "ring", arrow: "jet",
        figures: ["helix", "tornado", "breath", "breath", "lean", "butterfly"], rules: ["comet", "pendulum"],
        bonus: ["x2", "shield", "magnet", "ghost", "slow"] },
      { key: "fusion", name: "Fusion", music: { from: 139.53, length: 27.095 },// the finale, stopped before the fade-out
        ropes: ["#5a7bff", "#fff1dc", "#6dff9e"],
        ground: ["#2a1810", "#140b07", "#060302"], glow: ["#ff6a1c", 0.18], sky: "embers", tint: "#ffb347",
        dot: "dot", arrow: "prow",
        figures: ["cascade", "eight", "spring", "plait", "tornado"],
        rules: ["elec", "pad", "laser", "blink", "break", "comet", "pendulum"],
        bonus: ["x2", "shield", "magnet", "ghost", "slow"] }
    ],
    biomeFrom: [1, 7, 13, 19, 25],   // the LEVEL each biome opens on

    /* THE ENDLESS RUN (web target, after 90/90): every hazard, rule, figure and
       pickup of every biome is dealt in the same run, on ONE life, with no
       finish. Only the look and the bed walk through the biomes.
         biomeM  metres between two biomes: it opens on one drawn at random and
                 then goes on through the list in order, looping
         climb   px/s added to the scroll for every second it has run past the
                 ramp, on top of the top speed, so the run always ends        */
    endless: { biomeM: 300, climb: 5 },

    rule: {
      rate:       [0.2, 0.38],   // share of hazard slots a biome's rules take, first..last level of its stretch
      mixRate:    0.34,          // Fusion: what the six older rules share between them
      /* FUSION's own: one rope at a time is ELECTRIFIED. It sparks and blinks
         for `warn` seconds — harmless — then the whole rope is live for
         `live` seconds, being on it then is a crash, and the next one comes
         `gap` later. `grace` is the coyote time at the switch: a hop given in
         the first moments of the live phase still gets away clean. */
      elec:       { warn: 2.0, live: 2.0, grace: 0.3, gap: [1.6, 3.4] },
      cometSpeed: [150, 230],    // progress px/s a comet slides down its rope, on top of the scroll
      breakLen:   [140, 220],    // length of a hole, progress px — always shorter than play.jumpLen
      blinkPeriod: [1.5, 1.15],  // seconds of one sleep + wake of a blinking mine
      blinkOn:    0.55,          // ...the share of it the mine is armed
      swingPeriod: [2.0, 1.5],   // seconds of one swing of a pendulum, there and back
      airGems:    0.6            // chance a hole or a laser carries gems along the jump's arc
    }
  };

  /* ===================================================================
     2. ASSETS — embedded base64 data URIs only (no network requests ever).
     Generate entries with tools/lab/embed-asset.mjs. Prefer canvas drawing and
     WebAudio synth: every embedded byte counts against the 5 MB budget.
     =================================================================== */
  var ASSETS = {
    images: {
      // triverse.png -> the app icon shown on the intro (460x460, JPEG q80)
      logo: "data:image/jpeg;base64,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"
    },
    sounds: {
      // The playable's bed: Neon's window of the track, the only stretch a
      // build with no levels plays (the web target ships the whole track,
      // web.music, and cuts it into the biomes' windows — CONFIG.biomes):
      //   ffmpeg -ss 16.08 -t 30.158 -i assets/audio/music/triverse.mp3 -ac 1 -ar 44100 -b:a 64k music.mp3
      music: "data:audio/mpeg;base64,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"
      // No sfx clip here: every key the game plays is a role of the house kit,
      // mapped by `sfx` in manifest.json and injected by the builder.
    }
  };

  /* ===================================================================
     6. GAME — TRIVERSE: ride one of three living ropes and stay alive.

     Three dotted ropes of light run up the screen, generated forever. The
     arrow rides one of them on a fixed line near the bottom; the world scrolls
     past it, and a swipe (or a tap on either side of the arrow) hops it onto
     the neighbouring rope. Gems and power-ups pay, mines and voids cost — and
     the ropes cross, so the rope that looked safe a second ago may not be. The
     run ends when the third life goes.

     COORDINATES. Every curve is a closed-form function of the PROGRESS
     coordinate `p` (world pixels travelled). A segment answers { x, y } with
     y === p everywhere except inside a loop, which is exactly what lets a
     loop double back on itself without breaking the scroll:

       straight  x = x0
       curve     x = smoothstep(x0 -> x1)              flat tangent at both ends
       sine      x = c + amp * sin(2pi (p-p0)/wl + ph) whole periods only
       loop      x = x0 + dir*r*(1 - cos th)
                 y = p + r*sin th,   th = 2pi (p-p0)/span

     The loop is tangent to the vertical at both ends (dx/dth = 0 there), so
     it chains onto anything, and it genuinely crosses itself as long as
     span < 2pi*r. Its y wanders +/- r around p: that is the arrow dipping
     down the screen and coming back while it flies the curl.

     THE GRID AND THE FIGURES. The three ropes are NOT generated independently:
     that is what used to leave two of them running a hair apart, which reads as
     a mess and cannot be played. Instead the world is built one BAND at a time
     — a progress interval that emits exactly one segment per rope — and every
     band starts and ends with the three ropes parked on a three-column grid,
     `slotHalf()` apart. The gap is therefore a constant of the level, not a
     lottery, and a figure is free to braid through it because the player has
     seen where the ropes will land.

     A band is one of twenty figures: rails (three straights), ribbon / coil
     (in-phase sines, wide or zigzag-tight — the gap never moves), zigzag (the
     same with corners), pulse (flat, then a heartbeat kick), braid (two ropes
     half a turn apart around a shared centre: the DNA weave), plait (a real
     three-strand braid, the pairs trading in turn), scissors (the two outer
     ropes swinging through the middle one and out past it), helix (all three a
     third of a turn apart: the full vrille) and tornado (the same, tight and
     fast), breath (the trio squeezing in and opening back out), funnel (closing
     to a narrow corridor and holding it), lean (packed against one side), jog
     (the middle rope stepping half a column aside), shift (the columns
     re-dealt, ropes crossing on the way), and the loop family — one curl, a
     figure eight (two lobes, opposite ways), a spiral (two or three lobes the
     same way), the butterfly (both outer ropes curling in at once) and the
     cascade (one curl per rope, in turn, across the trio).

     Phase is the whole trick: a sine that starts a quarter turn in leaves its
     rope at the edge of its swing rather than at the centre, so two ropes can
     share a centre and still begin `2*amp` apart. Whole periods only, so a
     figure always hands the ropes back to the grid it borrowed them from.

     SCREEN. sy(y) = anchorY - (y - camP). The camera IS the arrow's progress,
     so the arrow sits exactly on anchorY at all times except inside a loop.
     =================================================================== */
  var Game = (function () {
    var TAU = Math.PI * 2;
    var T = CONFIG.play;

    // --- world -------------------------------------------------------------
    var paths = null;                 // the three ropes
    var items, trail;                 // pickups ahead, breadcrumbs behind

    // --- run state ---------------------------------------------------------
    var lane, prevLane, switchT, switchDir, switchLock;
    var camP, prevP, speed, runT;
    var score, pick, gems, chain, bestChain, loops;
    var lives, shield, mult, multT, invT;
    var endlessNow = false, endBio = 0, endNext = 0, maxLives = 3;   // the endless run (applyLevel, reset)
    var dist, distShown, distT;
    var nextItemP, lastHazardP, lastPairP, nextMile, loopSeg, best, lastPop;
    var gates;                 // mine pairs, and the rope each one leaves open
    var arrowX, arrowY, arrowAng;

    // --- the band generator ------------------------------------------------
    var genP = 0;                     // progress the three ropes are built to
    var curX = [0, 0, 0];             // each rope's x at genP
    var slotRope = [0, 1, 2];         // slotRope[column] = the rope parked there
    var sway = 0;                     // lateral drift of the whole grid
    var onGrid = true;                // false right after a helix

    // --- cached per layout / per skin --------------------------------------
    var anchorY = 0, pMin = 0, pMax = 0, bgGrad = null, sparks = [];
    var dotDim = [], dotHot = [], dotKey = "";   // pre-rendered rope dots, one per colour
    var glowGrad = null, beamGrad = null;        // the biome's glow and prism beam
    // --- the biome (web target) ----------------------------------------------
    var BIO = CONFIG.biomes[0];       // the biome being played, set by applyLevel
    var RULES = [], RATE = 0, STEP = 0;   // its rules, their share of the slots, 0..1 through the stretch
    var allBonus = CONFIG.biomes[0].bonus;   // the pickups dealt in the endless run: every biome's
    var elecOn = false, elec = null, elecWait = 0;   // Fusion's electrified rope, and the wait for the next
    // --- the jump, the fall, the timed pickups --------------------------------
    var jumpP = -1e9, wasAir = false, edgeT = 0;           // the jump's start, in progress
    var falling = false, fallT = 0, fallX = 0, fallP = 0, fallAng = 0, fallFree = false;
    var magnetT = 0, ghostT = 0, rampT = 0;                // rampT drives the speed ramp: "slow" and a lost life reset it
    var flashT = 0, flashIn = 3, bolt = null, deco = [];   // the storm's lightning, the comets' sky

    /* Scratch points. Allocating inside the frame loop is what makes a mobile
       WebView stutter, so every curve evaluation writes into one of these. */
    var pa = { x: 0, y: 0 }, pb = { x: 0, y: 0 }, pc = { x: 0, y: 0 }, pp = { x: 0, y: 0 };
    var sa = { x: 0, y: 0 }, sb = { x: 0, y: 0 };          // generator-side scratch

    // True during the endless run only (CONFIG.endlessRun, written by the level map's shell).
    function isEndless() { return CONFIG.endlessRun === true; }
    function ease(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
    function sy(y) { return anchorY - (y - camP); }

    /* ====================================================================
       THE ROPES — generation and evaluation
       ==================================================================== */

    // Kinds: 0 straight, 1 curve, 2 sine (phased), 3 loop.
    function segEval(s, p, out) {
      var t, u, th;
      if (s.k === 0) { out.x = s.x; out.y = p; }
      else if (s.k === 1) {
        t = (p - s.p0) / (s.p1 - s.p0);
        u = ease(t);
        out.x = s.x0 + (s.x1 - s.x0) * u; out.y = p;
      } else if (s.k === 2) {
        out.x = s.x + s.amp * Math.sin(TAU * (p - s.p0) / s.wl + s.ph); out.y = p;
      } else {
        th = TAU * (p - s.p0) / (s.p1 - s.p0);
        out.x = s.x + s.dir * s.r * (1 - Math.cos(th));
        out.y = p + s.r * Math.sin(th);
      }
    }

    // The segment covering `p` (clamped to the ends of the live window).
    function pathSeg(path, p) {
      var segs = path.segs, i;
      for (i = 0; i < segs.length; i++) if (p < segs[i].p1) return segs[i];
      return segs[segs.length - 1];
    }
    function pathPoint(path, p, out) { segEval(pathSeg(path, p), p, out); }
    function pathX(i, p) { pathPoint(paths[i], p, pc); return pc.x; }

    /* Dots are laid out every `step` progress pixels from the START of their
       segment, so they never crawl or shimmer as the camera moves. `step` is
       pre-divided by how much the curve stretches arc length, which keeps the
       rope evenly dotted through a sine and through a loop. */
    function dotStep(kind, a, b) {
      if (kind === 2) return T.dot / Math.sqrt(1 + (a * TAU / b) * (a * TAU / b) * 0.5);
      if (kind === 3) return T.dot * b / Math.sqrt(a * a + b * b);
      return T.dot;
    }

    /* --- the grid ---------------------------------------------------------
       Three columns, `slotHalf()` apart, the whole set drifting sideways by
       `sway` so it never looks ruled. Bands hand the ropes back to it, which is
       what makes the gap between two ropes a property of the level instead of a
       coincidence of two independent random walks. */
    function slotHalf() { return Layout.w * 0.5 - T.edge; }
    function slotX(s) { return Layout.cx + sway + (s - 1) * slotHalf(); }

    // Free space on one side of x before the play area runs out.
    function wallRoom(x, dir) {
      return dir > 0 ? (Layout.right - 26) - x : x - (Layout.left + 26);
    }

    // --- segment emitters. Each keeps curX[i] honest for the next band. -----
    function emitStraight(i, p0, p1) {
      paths[i].segs.push({ k: 0, p0: p0, p1: p1, x: curX[i], step: T.dot });
    }
    function emitCurve(i, p0, p1, x1) {
      paths[i].segs.push({ k: 1, p0: p0, p1: p1, x0: curX[i], x1: x1, step: T.dot * 0.86 });
      curX[i] = x1;
    }
    /* A phased sine — the figure engine. `ph` decides where on the swing the
       rope enters, so a caller can put two ropes on the SAME centre and still
       start them `2*amp` apart (they then weave through each other), or fan
       three of them a third of a turn apart. `n` whole periods, so x comes back
       to where it started and curX needs no update. */
    function emitSine(i, p0, wl, n, center, amp, ph) {
      paths[i].segs.push({ k: 2, p0: p0, p1: p0 + wl * n, x: center, amp: amp, wl: wl,
                           ph: ph, step: dotStep(2, Math.abs(amp), wl) });
    }
    /* One lobe. `tag` is set on the last lobe of a figure only — that is the
       one checkLoop pays out, so a figure eight scores once, not twice. */
    function emitLoop(i, p0, span, r, dir, n, tag) {
      paths[i].segs.push({ k: 3, p0: p0, p1: p0 + span, x: curX[i], r: r, dir: dir,
                           step: dotStep(3, r, span / TAU), n: n, tag: tag });
    }

    /* Move the trio onto the columns, `perm[column]` naming the rope that lands
       on each. The band is long enough that the widest move still eases in and
       out flat, so a swap reads as a lane change rather than a jolt. */
    function ferryTo(perm) {
      var i, len = 0;
      for (i = 0; i < 3; i++) len = Math.max(len, Math.abs(slotX(i) - curX[perm[i]]));
      len = clamp(250 + len * 1.05, 280, 660);
      for (i = 0; i < 3; i++) emitCurve(perm[i], genP, genP + len, slotX(i));
      slotRope = perm; onGrid = true; genP += len;
    }
    /* Fan back onto the grid the short way: leftmost rope to the left column,
       so nobody crosses anybody on a band that is only housekeeping. */
    function ferryHome() {
      var ord = [0, 1, 2];
      ord.sort(function (u, v) { return curX[u] - curX[v]; });
      ferryTo(ord);
    }

    /* The catalogue, as weights. Braids are the signature figure, the helix and
       the big loop tricks are rare enough to stay events. The second ten
       (plait onwards) came in 1.3.0; together they hold a little under half
       the draws, so a run still reads as the same game with more in it. */
    var FIGURES = ["rails", "rails", "ribbon", "ribbon", "coil", "coil",
                   "braid", "braid", "braid", "breath", "breath", "helix",
                   "shift", "shift", "shift", "loop", "loop", "eight", "spring",
                   "plait", "plait", "scissors", "scissors", "funnel", "lean",
                   "zigzag", "zigzag", "pulse", "pulse", "jog", "jog",
                   "tornado", "butterfly", "cascade"];
    var FIG = FIGURES;                // the catalogue plus the biome's own weights (applyLevel)
    var wantRails = false;            // a laser or a hole is waiting for a long straight...
    var pendingRule = null;           // ...and which one: it takes the next slot that reaches the rails
    // Re-dealings of the three columns, identity excluded: a shift must move.
    var SHIFTS = [[1, 0, 2], [0, 2, 1], [2, 1, 0], [1, 2, 0], [2, 0, 1]];

    // `long` is a run asked for by a laser or a hole, which only stand on straights.
    function pushRails(p0, long) {
      var len = long ? Rand.range(560, 700) : Rand.range(190, 330), i;
      for (i = 0; i < 3; i++) emitStraight(i, p0, p0 + len);
      genP = p0 + len;
    }

    /* Half a braid: the two ropes on columns `a` and `a + 1` trade places over
       half a period while the third holds its column. A sine leaves and lands
       on the extremes of its swing, so both ends are flat and the swap chains
       onto anything — several in a row, alternating pairs, are the plait. */
    function swapPair(a, len) {
      var ia = slotRope[a], ib = slotRope[a + 1], ic = slotRope[a === 0 ? 2 : 0],
          center = (slotX(a) + slotX(a + 1)) * 0.5, amp = (slotX(a + 1) - slotX(a)) * 0.5;
      emitSine(ia, genP, len * 2, 0.5, center, amp, -Math.PI / 2);   // column a -> a + 1
      emitSine(ib, genP, len * 2, 0.5, center, amp,  Math.PI / 2);   // column a + 1 -> a
      emitStraight(ic, genP, genP + len);
      curX[ia] = slotX(a + 1); curX[ib] = slotX(a);
      slotRope[a] = ib; slotRope[a + 1] = ia;
      genP += len;
    }

    /* Ease the trio onto `xs` (one x per column), hold them there for `hold`,
       and fan them back onto the grid in the same order: a figure made of three
       lane changes nobody has to make. */
    function holdAt(xs, hold) {
      var i, len = 0;
      for (i = 0; i < 3; i++) len = Math.max(len, Math.abs(xs[i] - curX[slotRope[i]]));
      len = clamp(220 + len * 1.05, 260, 560);
      for (i = 0; i < 3; i++) emitCurve(slotRope[i], genP, genP + len, xs[i]);
      genP += len;
      for (i = 0; i < 3; i++) emitStraight(slotRope[i], genP, genP + hold);
      genP += hold;
      ferryTo(slotRope.slice());
    }

    // One leg of an in-phase jink: every rope eases to its own `base` + `off`.
    function jinkTo(base, off, len) {
      var i;
      for (i = 0; i < 3; i++) emitCurve(i, genP, genP + len, base[i] + off);
      genP += len;
    }
    function holdAll(len) {
      var i;
      for (i = 0; i < 3; i++) emitStraight(i, genP, genP + len);
      genP += len;
    }

    function pushBand() {
      var p0 = genP, kind, i, a, b, ia, ib, ic, center, amp, wl, n, ph, xs, len,
          off, mid, li, gapL, gapR, r, dir, spans, total, q, k, base, order, tag;

      // A helix parks the ropes off the grid: spend the next band fanning them
      // back onto it, and nothing else.
      if (!onGrid) { ferryHome(); return; }
      if (wantRails) { wantRails = false; pushRails(p0, true); return; }

      kind = p0 < T.calmP ? Rand.pick(["rails", "ribbon", "shift"]) : Rand.pick(FIG);

      if (kind === "rails") { pushRails(p0); return; }

      if (kind === "shift") {
        // the grid itself slides a little, then the columns are re-dealt: the
        // ropes cross once, cleanly, in plain sight
        sway = clamp(sway + Rand.range(-T.sway, T.sway), -T.sway, T.sway);
        a = Rand.pick(SHIFTS);
        ferryTo([slotRope[a[0]], slotRope[a[1]], slotRope[a[2]]]);
        return;
      }

      if (kind === "ribbon" || kind === "coil") {
        // in phase: the three swing together, so a tight zigzag is exactly as
        // readable as a straight — the gap simply travels with them
        amp = Math.min(kind === "coil" ? 42 : 58,
                       Math.min(wallRoom(slotX(0), -1), wallRoom(slotX(2), 1)));
        if (amp < 22) { pushRails(p0); return; }          // pinned to the walls
        wl = kind === "coil" ? Rand.range(160, 220) : Rand.range(320, 460);
        n  = kind === "coil" ? Rand.int(3, 4) : Rand.int(1, 2);
        for (i = 0; i < 3; i++) emitSine(i, p0, wl, n, curX[i], amp, 0);
        genP = p0 + wl * n;
        return;
      }

      if (kind === "braid") {
        // THE DNA WEAVE. Two neighbours share a centre half a turn apart, so
        // each one starts on the other's column and they trade twice a period.
        a = Rand.chance(0.5) ? 0 : 1; b = a + 1;
        ia = slotRope[a]; ib = slotRope[b]; ic = slotRope[3 - a - b];
        center = (slotX(a) + slotX(b)) * 0.5;
        amp = (slotX(b) - slotX(a)) * 0.5;
        wl = Rand.range(320, 440); n = Rand.int(1, 2);
        emitSine(ia, p0, wl, n, center, amp, -Math.PI / 2);   // enters on column a
        emitSine(ib, p0, wl, n, center, amp,  Math.PI / 2);   // ...and on column b
        // the odd rope holds its column: a weave needs something still to read
        // against, and it is where a cautious player will sit it out
        emitStraight(ic, p0, p0 + wl * n);
        genP = p0 + wl * n;
        return;
      }

      if (kind === "helix" || kind === "tornado") {
        // THE VRILLE. All three around one centre, a third of a turn apart.
        // sin(-2pi/3) < sin(0) < sin(2pi/3), so handing the phases out left to
        // right means the run-in never tangles. The TORNADO is the same twist
        // pulled tight: a narrower column, a shorter turn, more of them.
        center = Layout.cx + sway;
        amp = slotHalf() * (kind === "tornado" ? 0.5 : 0.68);
        ph = [-TAU / 3, 0, TAU / 3];
        xs = []; len = 0;
        for (i = 0; i < 3; i++) xs.push(center + amp * Math.sin(ph[i]));
        for (i = 0; i < 3; i++) len = Math.max(len, Math.abs(xs[i] - curX[slotRope[i]]));
        len = clamp(240 + len * 1.05, 270, 620);
        for (i = 0; i < 3; i++) emitCurve(slotRope[i], p0, p0 + len, xs[i]);
        genP = p0 + len;
        if (kind === "tornado") { wl = Rand.range(190, 240); n = Rand.int(2, 3); }
        else { wl = Rand.range(330, 450); n = Rand.int(1, 2); }
        for (i = 0; i < 3; i++) emitSine(slotRope[i], genP, wl, n, center, amp, ph[i]);
        genP += wl * n;
        onGrid = false;                    // ends off the grid, by construction
        return;
      }

      if (kind === "breath") {
        /* The trio squeezes towards the middle and opens back out, in step.
           x_i = centre + off_i * f, f = mid + (1-mid) cos th, so f is 1 at both
           ends (the columns) and never dips under 2*mid-1 ~ 0.6 of the spread —
           it breathes, it does not collapse. */
        center = Layout.cx + sway;
        mid = Rand.range(0.80, 0.88);
        wl = Rand.range(320, 440); n = Rand.int(1, 2);
        for (i = 0; i < 3; i++) {
          off = slotX(i) - center;
          if (Math.abs(off) < 4) emitStraight(slotRope[i], p0, p0 + wl * n);
          else emitSine(slotRope[i], p0, wl, n, center + off * mid,
                        off * (1 - mid), Math.PI / 2);
        }
        genP = p0 + wl * n;
        return;
      }

      if (kind === "plait") {
        // THE PLAIT. A real three-strand braid: the left pair trades, then the
        // right pair, then the left again — every rope passes over the middle
        // in turn, which is how hair is braided.
        a = Rand.chance(0.5) ? 0 : 1;
        n = Rand.int(4, 6); len = Rand.range(170, 220);
        for (i = 0; i < n; i++) { swapPair(a, len); a = 1 - a; }
        return;
      }

      if (kind === "scissors") {
        // THE SCISSORS. The two outer ropes swing right through the middle one
        // and out past it, then come home: two blades crossing over a still
        // pin. All three meet at one point on the way, a crossing the hazard
        // rule keeps clear like any other; at the far end of the swing each
        // blade stands half a column past the pin, well clear of it.
        amp = slotHalf() * 0.75;
        wl = Rand.range(440, 560);
        emitSine(slotRope[0], p0, wl, 1, slotX(0) + amp, amp, -Math.PI / 2);
        emitSine(slotRope[2], p0, wl, 1, slotX(2) - amp, amp,  Math.PI / 2);
        emitStraight(slotRope[1], p0, p0 + wl);
        genP = p0 + wl;
        return;
      }

      if (kind === "funnel") {
        // THE FUNNEL. The trio closes in on the middle until the lanes are as
        // narrow as a hazard allows, runs that corridor, and opens back out.
        center = Layout.cx + sway;
        off = Math.max(T.hazardApart + 14, slotHalf() * 0.52);
        holdAt([center - off, center, center + off], Rand.range(220, 380));
        return;
      }

      if (kind === "lean") {
        // THE LEAN. The trio packs itself against one side — the outer column
        // there holds, the other two close in on it — leaving half the frame
        // empty, then stands back up.
        off = slotHalf() * 0.7;
        if (Rand.chance(0.5)) holdAt([slotX(0), slotX(0) + off, slotX(0) + off * 2], Rand.range(200, 340));
        else holdAt([slotX(2) - off * 2, slotX(2) - off, slotX(2)], Rand.range(200, 340));
        return;
      }

      if (kind === "zigzag" || kind === "pulse") {
        // In phase, like the ribbon, so the gap travels with the trio; the
        // swing is capped by the walls the same way.
        amp = Math.min(kind === "zigzag" ? 52 : 58, Math.min(wallRoom(slotX(0), -1), wallRoom(slotX(2), 1)));
        if (amp < 22) { pushRails(p0); return; }
        base = curX.slice();
        if (kind === "zigzag") {
          // THE ZIGZAG. A ribbon with corners: short eased legs, left, right,
          // left, each one flat at both ends so the turn reads as a corner.
          len = Rand.range(120, 160); n = Rand.int(2, 3);
          jinkTo(base, amp, len * 0.6);
          for (k = 0; k < n; k++) { jinkTo(base, -amp, len); jinkTo(base, amp, len); }
          jinkTo(base, 0, len * 0.6);
        } else {
          // THE PULSE. Flat, then a beat — a kick to one side and back through
          // the other, like a trace on a heart monitor. Two or three beats.
          dir = Rand.chance(0.5) ? 1 : -1; n = Rand.int(2, 3);
          for (k = 0; k < n; k++) {
            holdAll(Rand.range(110, 170));
            jinkTo(base, amp * dir, 80);
            jinkTo(base, -amp * 0.55 * dir, 110);
            jinkTo(base, 0, 80);
          }
        }
        return;
      }

      if (kind === "jog") {
        // THE JOG. The middle rope steps half a column aside, runs there, and
        // steps back: for a moment the trio is two ropes close and one far.
        li = slotRope[1];
        off = slotX(1) + (Rand.chance(0.5) ? 1 : -1) * slotHalf() * 0.5;
        len = Rand.range(220, 280); q = Rand.range(160, 280);
        emitCurve(li, p0, p0 + len, off);
        emitStraight(li, p0 + len, p0 + len + q);
        emitCurve(li, p0 + len + q, p0 + len * 2 + q, slotX(1));
        for (i = 0; i < 3; i++) if (i !== li) emitStraight(i, p0, p0 + len * 2 + q);
        genP = p0 + len * 2 + q;
        return;
      }

      if (kind === "butterfly") {
        // THE BUTTERFLY. Both outer ropes curl in towards the middle at once,
        // mirror images, one or two lobes each: two wings around a still body.
        // Each wing is sized like a loop — it may come close to the body,
        // never touch it — and the two never meet, since the body is between.
        a = slotRope[0]; b = slotRope[2]; ic = slotRope[1];
        r = Math.min(T.loopR, (Math.min(curX[ic] - curX[a], curX[b] - curX[ic]) - T.loopClear) * 0.5);
        if (r < 44) { pushRails(p0); return; }
        n = Rand.int(1, 2); spans = []; total = 0;
        for (i = 0; i < n; i++) { q = r * Rand.range(1.9, 2.5); spans.push(q); total += q; }
        emitStraight(ic, p0, p0 + total);
        q = p0;
        for (i = 0; i < n; i++) {
          tag = i === n - 1 ? "Butterfly!" : null;
          emitLoop(a, q, spans[i], r,  1, n, tag);
          emitLoop(b, q, spans[i], r, -1, n, tag);
          q += spans[i];
        }
        genP = p0 + total;
        return;
      }

      if (kind === "cascade") {
        // THE CASCADE. One curl per rope, in turn, across the trio: the outer
        // rope curls in, the middle one curls the same way, the far one curls
        // back — a wave of loops rolling across the lanes. One at a time, so
        // each curl only ever has its two still neighbours to keep clear of.
        order = Rand.chance(0.5) ? [0, 1, 2] : [2, 1, 0];
        dir = order[0] === 0 ? 1 : -1;
        r = Math.min(T.loopR, (slotHalf() - T.loopClear) * 0.5);
        if (r < 44) { pushRails(p0); return; }
        spans = []; total = 0;
        for (k = 0; k < 3; k++) { q = r * Rand.range(1.9, 2.4); spans.push(q); total += q; }
        q = p0;
        for (k = 0; k < 3; k++) {
          li = slotRope[order[k]];
          if (q > p0) emitStraight(li, p0, q);
          emitLoop(li, q, spans[k], r, k < 2 ? dir : -dir, 1, "Loop!");
          if (q + spans[k] < p0 + total) emitStraight(li, q + spans[k], p0 + total);
          q += spans[k];
        }
        genP = p0 + total;
        return;
      }

      /* THE LOOP FAMILY — one rope curls while the other two hold their column.
         A lobe reaches 2r sideways, so the radius is capped by the room between
         the rope and whatever it bulges towards, minus `loopClear`: the curl may
         come close to a neighbour, never touch it. An eight needs room on both
         sides, so it is always flown from the middle column. */
      li = kind === "loop" ? slotRope[Rand.int(0, 2)] : slotRope[1];
      gapL = wallRoom(curX[li], -1); gapR = wallRoom(curX[li], 1);
      for (i = 0; i < 3; i++) {
        if (i === li) continue;
        if (curX[i] < curX[li]) gapL = Math.min(gapL, curX[li] - curX[i]);
        else                    gapR = Math.min(gapR, curX[i] - curX[li]);
      }
      if (kind === "eight") {
        dir = Rand.chance(0.5) ? 1 : -1;
        r = Math.min(T.loopR, (Math.min(gapL, gapR) - T.loopClear) * 0.5);
      } else {
        dir = gapR >= gapL ? 1 : -1;
        r = Math.min(T.loopR, (Math.max(gapL, gapR) - T.loopClear) * 0.5);
      }
      if (r < 44) { pushRails(p0); return; }              // no room for a lobe
      n = kind === "loop" ? 1 : kind === "eight" ? 2 : Rand.int(2, 3);

      spans = []; total = 0;
      for (i = 0; i < n; i++) {
        // span < 2pi*r is what makes it a real loop; low in that range reads as
        // a round curl, high as a lazy S
        q = r * Rand.range(1.8, 2.7);
        spans.push(q); total += q;
      }
      for (i = 0; i < 3; i++) if (i !== li) emitStraight(i, p0, p0 + total);
      q = p0;
      for (i = 0; i < n; i++) {
        emitLoop(li, q, spans[i], r, kind === "eight" && (i % 2) ? -dir : dir, n,
                 i === n - 1 ? (n === 1 ? "Loop!" : kind === "eight" ? "Figure 8!" : "Spiral!")
                             : null);
        q += spans[i];
      }
      genP = p0 + total;
    }

    /* Generate up to `horizon` and drop what the camera has left behind. Bands
       always advance genP, so this cannot spin. */
    function buildAll(horizon) {
      var i, segs;
      while (genP < horizon) pushBand();
      for (i = 0; i < 3; i++) {
        segs = paths[i].segs;
        while (segs.length > 1 && segs[0].p1 < camP - 700) segs.shift();
      }
    }

    /* ====================================================================
       PICKUPS — gems pay, hazards cost
       ==================================================================== */

    function diff() { return Math.min(1, dist / T.diffFull); }
    function hazardChance() { return T.hazardMin + (T.hazardMax - T.hazardMin) * diff(); }
    function hazardGap()    { return T.gapFar - (T.gapFar - T.gapNear) * diff(); }
    function pairChance()   { return clamp((diff() - T.pairFrom) / (1 - T.pairFrom), 0, 1) * T.pairMax; }
    function otherLane() { return (lane + 1 + Rand.int(0, 1)) % 3; }
    function lead() { return Math.max(T.leadMin, speed * T.leadTime); }

    /* A hazard may never sit on a crossing. Two ropes running side by side is
       exactly where the player cannot tell WHICH one carries the mine, and a
       death you could not read is the one thing a playable must not do. So a
       candidate spot is only accepted when the other two ropes stay `hazardApart`
       design px away over a whole `hazardClear` window around it — the mine is
       then unmistakably on one rope, for long enough to be read and dodged.
       And IN FRONT of it, over the lead, no two ropes cross at all: that is
       where the dodge is given, and a hop given mid-crossing lands on the
       wrong rope (`calm`). */
    function crossingFree(idx, p) {
      return !elecBlocks(p) && freeRange(idx, p - T.hazardClear, p + T.hazardClear) && calm(p - lead(), p);
    }
    // True when rope `idx` is a plain straight over the whole stretch.
    function straight(idx, from, stop) {
      var segs = paths[idx].segs, i, s;
      for (i = 0; i < segs.length; i++) {
        s = segs[i];
        if (s.p1 <= from || s.p0 >= stop) continue;
        if (s.k !== 0) return false;
      }
      return true;
    }
    // One rope kept apart from the other two over a whole stretch.
    function freeRange(idx, from, stop) {
      var i, q;
      for (i = 0; i < 3; i++) {
        if (i === idx) continue;
        for (q = from; q <= stop; q += 20) {
          pathPoint(paths[idx], q, sa);
          pathPoint(paths[i], q, sb);
          if (Math.abs(sa.x - sb.x) < T.hazardApart) return false;
        }
      }
      return true;
    }
    // No two of the three ropes close together anywhere over a stretch.
    function calm(from, stop) {
      var q, x0, x1, x2;
      for (q = from; q <= stop; q += 20) {
        x0 = pathX(0, q); x1 = pathX(1, q); x2 = pathX(2, q);
        if (Math.abs(x0 - x1) < T.hazardApart || Math.abs(x0 - x2) < T.hazardApart ||
            Math.abs(x1 - x2) < T.hazardApart) return false;
      }
      return true;
    }
    /* Walk forward until a clear spot turns up: first the three ropes at `p`
       (the arrow's own rope first, that is what forces a jump), then a little
       further along. Returns the accepted { path, p } or null. */
    function hazardSpot(p, len) {
      var tries, i, order;
      // eight steps of 140: far enough to walk out past a whole braid or plait,
      // so the calm the lead asks for moves a hazard rather than deleting it
      for (tries = 0; tries < 8; tries++) {
        // The test has to read the real ropes: past `genP` a segment lookup
        // extrapolates the last curve, which is not the shape the generator will
        // actually commit. Growing them first costs nothing — bands are built
        // forward only, and never re-rolled.
        buildAll(p + (len || 0) + T.hazardClear + 100);
        order = Rand.chance(0.55) ? [lane, (lane + 1) % 3, (lane + 2) % 3]
                                  : [Rand.int(0, 2), lane, (lane + 1) % 3];
        for (i = 0; i < 3; i++) {
          if (len ? !elecBlocks(p) && straight(order[i], p - 80, p + len + 80) &&
                    freeRange(order[i], p - 60, p + len + 60) && calm(p - lead(), p)
                  : crossingFree(order[i], p)) return { path: order[i], p: p };
        }
        p += 140;
      }
      return null;
    }
    // The three ropes at progress `p`, left to right.
    function ropesAt(p) {
      var o = [0, 1, 2];
      o.sort(function (u, v) { return pathX(u, p) - pathX(v, p); });
      return o;
    }

    function pushMine(p, idx) {
      items.push({ p: p, path: idx, seed: Rand.range(0, TAU), type: "mine" });
    }

    /* TWO MINES ABREAST — the pressure beat the run builds towards. Both sit at
       the same progress, on two of the three ropes, so the wall can only be
       crossed through the third one.

       The crossing rule is turned around for a pair: it is the FREE rope that
       has to stand clear of the other two, because that is the thing the player
       must read from far away. The two mined ropes may run as close together as
       they like — either one kills, so there is nothing to tell apart. */
    function spawnPair(p) {
      var tries, i, free, order;
      for (tries = 0; tries < 8; tries++) {
        buildAll(p + T.hazardClear + 60);
        // Leave open a rope the arrow is NOT on: a wall you can ignore is not a
        // wall. Occasionally spare the current rope anyway, so a pair is never
        // a reflex the player can play blind.
        order = Rand.chance(0.78) ? [(lane + 1) % 3, (lane + 2) % 3, lane]
                                  : [lane, (lane + 1) % 3, (lane + 2) % 3];
        for (i = 0; i < 3; i++) {
          free = order[i];
          if (!crossingFree(free, p)) continue;
          pushMine(p, (free + 1) % 3);
          pushMine(p, (free + 2) % 3);
          gates.push({ p: p, free: free });
          lastHazardP = p; lastPairP = p;
          // a pair earns the player a breather: the next hazard is pushed back
          nextItemP = p + hazardGap() * T.pairAfter + Rand.range(60, 200);
          return true;
        }
        p += 150;
      }
      return false;
    }

    /* ---- the biome's rules ------------------------------------------------
       Each takes a hazard slot, so a stretch with a rule is not simply a
       stretch with more to dodge: the rule REPLACES some of the mines. */
    function lerpRule(r) { return r[0] + (r[1] - r[0]) * STEP; }
    function ruleKind() {
      var k = [], i;
      for (i = 0; i < RULES.length; i++) if (RULES[i] !== "elec") k.push(RULES[i]);
      return k.length ? Rand.pick(k) : null;
    }
    function isHazard(it) { return it.type !== "gem" && it.type !== "star" && it.type !== "x2" &&
                                   it.type !== "shield" && it.type !== "magnet" && it.type !== "ghost" &&
                                   it.type !== "slow"; }
    // Gems along the jump's arc: they only pay to an arrow in the air.
    function airGems(path, from, stop) {
      var n = 3, i;
      for (i = 0; i < n; i++) items.push({ p: from + (stop - from) * (i + 0.5) / n, path: path, type: "gem", air: true, seed: 0 });
    }
    /* A rule MET for the first time is named once per player, ever, by a
       notice that says the title of the rule's page of the guide and opens it
       from the "!" log (Notify.learn, which keeps the memory). It fires as the hazard is dealt,
       just above the frame, so the notice and the hazard arrive together.
       Only what the frame cannot say is named: the gesture a laser or a hole
       asks for, the sleep of a blinking mine, a comet's slide and the live
       rope's warning. A springboard and a pendulum read at a glance. */
    function met(kind) {
      if (kind === "laser")         Notify.learn("laser");
      else if (kind === "blink")    Notify.learn("blink");
      else if (kind === "break")    Notify.learn("break");
      else if (kind === "comet")    Notify.learn("comet");
      else if (kind === "elec")     Notify.learn("elec");
    }

    function spawnRule(kind, p) {
      if (!dealRule(kind, p)) return false;
      met(kind);
      return true;
    }
    function dealRule(kind, p) {
      var tries, i, len, v, pm, s, o, k, dir, a, b;
      if (kind === "pad") {
        /* A SPRINGBOARD: the arrow that rides over it is thrown onto the next
           rope on the side it points to. It stands where that rope exists and
           both ropes are calm, and the rope it throws to is kept clear after. */
        for (tries = 0; tries < 4; tries++, p += 150) {
          buildAll(p + T.hazardClear + 60);
          o = ropesAt(p);
          k = Rand.int(0, 2);
          dir = k === 0 ? 1 : k === 2 ? -1 : (Rand.chance(0.5) ? 1 : -1);
          if (!crossingFree(o[k], p) || !freeRange(o[k + dir], p - 60, p + T.hazardClear)) continue;
          items.push({ p: p, path: o[k], dir: dir, type: "pad", seed: 0 });
          lastHazardP = p;
          nextItemP = p + Rand.range(hazardGap(), hazardGap() + 160);
          return true;
        }
        return false;
      }
      if (kind === "laser") {
        /* A LASER: a beam across the three ropes. No rope dodges it — only
           the jump does, and the jump is as long as the beam's warning is
           wide, so it asks for timing rather than a lane. It stands only
           across three STRAIGHT ropes, so the take-off and the landing are
           never on a curve; when none is in reach, the generator is asked for
           a long run of rails and the beam waits for it. Gems may ride the
           arc on one rope, for a jump taken where they are. */
        for (tries = 0; tries < 8; tries++, p += 140) {
          buildAll(p + T.jumpLen + 100);
          if (elecBlocks(p) || !straight(0, p - 220, p + 220) || !straight(1, p - 220, p + 220) ||
              !straight(2, p - 220, p + 220)) continue;
          items.push({ p: p, type: "laser", path: -1, seed: Rand.range(0, TAU) });
          if (Rand.chance(CONFIG.rule.airGems)) airGems(Rand.int(0, 2), p - T.jumpLen * 0.3, p + T.jumpLen * 0.3);
          lastHazardP = p;
          nextItemP = p + Rand.range(hazardGap() * 1.2, hazardGap() * 1.2 + 160);
          return true;
        }
        wantRails = true;
        return false;
      }
      if (kind === "blink") {
        /* A BLINKING MINE: armed, then asleep, on a beat. It can be dodged
           like any mine — or ridden through while it sleeps. */
        s = hazardSpot(p);
        if (!s) return false;
        items.push({ p: s.p, path: s.path, type: "blink", seed: Rand.range(0, TAU),
                     period: lerpRule(CONFIG.rule.blinkPeriod), ph: Rand.range(0, 1) });
        lastHazardP = s.p;
        nextItemP = s.p + Rand.range(hazardGap(), hazardGap() + 200);
        return true;
      }
      if (kind === "break") {
        /* A HOLE: a stretch of one rope with nothing under it. A mine is a
           point and asks for a hop; this is a LENGTH, and it asks for a jump —
           or a hop before it and a wait after. Kept clear of every crossing
           all along, and calm in front, like a mine. */
        len = Rand.range(CONFIG.rule.breakLen[0], CONFIG.rule.breakLen[1]);
        s = hazardSpot(p, len);
        if (!s) { wantRails = true; return false; }     // only on a straight: ask for one
        items.push({ p: s.p, path: s.path, len: len, type: "break", seed: 0, hit: false });
        if (Rand.chance(CONFIG.rule.airGems)) airGems(s.path, s.p, s.p + len);
        lastHazardP = s.p + len;
        nextItemP = s.p + len + Rand.range(hazardGap(), hazardGap() + 160);
        return true;
      }
      if (kind === "comet") {
        /* A COMET slides down its rope towards the arrow, faster than the
           scroll brings it. Where it will MEET the arrow (`pm`, at today's
           speed) must be clear of every other hazard, or the dodge it asks for
           has nowhere to land; and its rope must be calm there. */
        p = Math.max(p, camP + T.ahead - 120);
        v = lerpRule(CONFIG.rule.cometSpeed);
        pm = camP + (p - camP) * speed / (speed + v);
        if (elecBlocks(pm)) return false;
        for (i = 0; i < items.length; i++) {
          if (isHazard(items[i]) && Math.abs(items[i].p - pm) < 240) return false;
        }
        i = Rand.chance(0.5) ? lane : otherLane();
        if (!crossingFree(i, pm)) { i = (i + 1) % 3; if (!crossingFree(i, pm)) return false; }
        items.push({ p: p, path: i, type: "comet", v: v, seed: Rand.range(0, TAU), hit: false });
        lastHazardP = p;
        nextItemP = p + Rand.range(hazardGap(), hazardGap() + 200);
        return true;
      }
      if (kind === "pendulum") {
        /* A PENDULUM: a mine swinging between two neighbouring ropes, resting
           a beat on each. The third rope is always clear; the two it swings
           over are clear by turns, so it is read as a rhythm, not a place. */
        for (tries = 0; tries < 4; tries++, p += 150) {
          buildAll(p + T.hazardClear + 60);
          o = ropesAt(p);
          k = Rand.int(0, 1);
          a = o[k]; b = o[k + 1];
          if (!crossingFree(a, p) || !crossingFree(b, p)) continue;
          items.push({ p: p, path: a, b: b, type: "pendulum", seed: Rand.range(0, TAU),
                       w: TAU / lerpRule(CONFIG.rule.swingPeriod), ph: Rand.range(0, TAU) });
          lastHazardP = p;
          nextItemP = p + Rand.range(hazardGap(), hazardGap() + 200);
          return true;
        }
        return false;
      }
      return false;
    }

    function spawnSingle(p) {
      var spot = hazardSpot(p);
      if (!spot) return false;
      items.push({ p: spot.p, path: spot.path, seed: Rand.range(0, TAU),
                   type: Rand.chance(0.72) ? "mine" : "void" });
      lastHazardP = spot.p;
      nextItemP = spot.p + Rand.range(hazardGap(), hazardGap() + 200);
      return true;
    }

    function spawnItems(horizon) {
      var p, i, n, gap, lp, wantPair, rk;
      /* While the first launch is being coached the ropes carry gems and
         bonuses and nothing that costs: no mine, no void, no rule of a biome.
         The one danger is the coach's own hole, and it takes no life. */
      var safe = Coach.active();
      while (nextItemP < horizon) {
        p = nextItemP;
        // the biome's rule first: it takes a hazard slot when it fits one
        // A laser or a hole that found no straight asked for rails and WAITS for
        // them: it skips the dice, so the rails it asked for are not wasted.
        rk = !safe && RATE > 0 && !elecBlocks(p) ? (pendingRule || ruleKind()) : null;
        if (rk && p - lastHazardP > hazardGap() && (rk === pendingRule || Rand.chance(RATE))) {
          if (spawnRule(rk, p)) { if (rk === pendingRule) pendingRule = null; continue; }
          if (wantRails) pendingRule = rk;
        }
        if (!safe && !elecBlocks(p) && Rand.chance(hazardChance()) && p - lastHazardP > hazardGap()) {
          // A pair by chance, or because it has been too long since the last one
          // — "regularly" has to survive a bad roll of the dice.
          wantPair = diff() > T.pairFrom &&
                     (Rand.chance(pairChance()) || p - lastPairP > T.pairEvery);
          if (!(wantPair ? spawnPair(p) : spawnSingle(p))) {
            // everything ahead is a tangle of crossings: leave this slot empty
            nextItemP = p + Rand.range(200, 320);
          }

        } else if (Rand.chance(0.16)) {
          // a pickup, out of the ones this biome deals (every biome's, in the endless run)
          items.push({ p: p, path: Rand.int(0, 2), type: Rand.pick(endlessNow ? allBonus : BIO.bonus), seed: 0 });
          nextItemP = p + Rand.range(250, 380);

        } else if (Rand.chance(0.14)) {
          // THE LURE: one mega gem alone on a rope the arrow is not on — worth
          // a move, and placed where the move is a clean one
          lp = otherLane();
          if (crossingFree(lp, p)) items.push({ p: p, path: lp, type: "star", seed: 0 });
          nextItemP = p + Rand.range(220, 320);

        } else {
          // a run of gems, often on a rope the arrow is NOT on
          lp = Rand.chance(0.45) ? lane : otherLane();
          n = Rand.int(3, 5); gap = Rand.range(70, 92);   // the gems are big: keep them apart
          for (i = 0; i < n; i++) {
            items.push({ p: p + i * gap, path: lp, seed: 0,
                         type: (i === n - 1 && Rand.chance(0.22)) ? "star" : "gem" });
          }
          nextItemP = p + n * gap + Rand.range(130, 260);
        }
      }
    }

    // Where a pendulum's mine is now, between its two ropes, resting at each end.
    function pendX(it) {
      var xa = pathX(it.path, it.p), xb = pathX(it.b, it.p);
      return xa + (xb - xa) * (0.5 - 0.5 * Math.cos(runT * it.w + it.ph));
    }
    // A blinking mine is armed for the first `blinkOn` of its period.
    function blinkOn(it) { return ((runT / it.period + it.ph) % 1) < CONFIG.rule.blinkOn; }

    function resolveItems() {
      var i, it;
      for (i = items.length - 1; i >= 0; i--) {
        it = items[i];
        if (it.p + (it.len || 0) < camP - 400) { items.splice(i, 1); continue; }
        if (it.type === "comet" || it.type === "break") continue;   // see moveComets / checkHoles
        if (it.p > camP || it.p <= prevP) continue;      // not crossed this frame
        if (it.type === "laser") {                       // the beam: only the air is clear of it
          items.splice(i, 1);
          if (!airborne()) crash();
          continue;
        }
        if (it.type === "pendulum") {                    // wherever the swing has the mine right now
          items.splice(i, 1);
          if (Math.abs(pendX(it) - arrowX) < 62) crash();
          continue;
        }
        // the magnet pulls every gem on the ground in, whatever rope it is on
        if (magnetT > 0 && (it.type === "gem" || it.type === "star") && !it.air) {
          items.splice(i, 1); collect(it); continue;
        }
        if (it.path !== lane) continue;                  // it belongs to another rope
        if (it.air && !airborne()) continue;             // the jump's gems are the jump's
        items.splice(i, 1);
        if (it.type === "blink" && !blinkOn(it)) continue;   // ridden through while it slept
        if (it.type === "pad") { padThrow(it); continue; }
        collect(it);
      }
    }

    function gainScore(v) { pick += v; }

    function collect(it) {
      var x = arrowX, y = arrowY, col = paths[it.path >= 0 ? it.path : lane].color, g;

      if (it.type === "gem" || it.type === "star") {
        chain++;
        if (chain > bestChain) bestChain = chain;
        gems++;
        g = (it.type === "star" ? 120 : 15 + Math.min(chain, 12) * 3) * mult;
        gainScore(g);
        HUD.punch(it.type === "star" ? "#ffd43b" : col);
        Fx.burst(x, y, { color: [col, "#ffffff"], count: it.type === "star" ? 20 : 11,
                         speed: it.type === "star" ? 420 : 280, life: 0.42, size: 5 });
        if (it.type === "star") {
          Fx.ring(x, y, { from: 16, to: 130, color: "#ffd43b", width: 6, life: 0.38 });
          Pop.show("bonus", { word: "Mega gem", sub: "+" + g, at: "upperLeft" });
          Sound.clip("mega", 1, 0.8);
        } else {
          // Gems arrive faster than a callout can be read: one pop per ~quarter
          // second, and the HUD punch plus the burst carry the ones in between.
          if (runT - lastPop > 0.24) {
            lastPop = runT;
            Pop.show("score", { word: "+" + g, at: { x: x, y: y - 116 }, cls: "pop-l" + lane });
          }
          // one sample, pitched by the chain: the run climbs as it grows
          Sound.clip("gem", 0.2, 1 + Math.min(chain, 14) * 0.045);
        }
        if (chain > 0 && chain % 6 === 0) {
          g = 50 * mult * (chain / 6);
          gainScore(g);
          Pop.show(chain >= 24 ? "ultra" : "combo", { word: Lang.t("Combo x") + chain, sub: "+" + g });
          Sound.clip("chain", 0.4, 1 + Math.min(chain, 24) * 0.008);
        }

      } else if (it.type === "x2") {
        mult = 2; multT = T.multTime;
        Pop.show("bonus", { word: "Score x2", at: "upperLeft" });
        Overlay.vignette("rgba(166,255,61,.8)", 1, 460);
        Fx.burst(x, y, { color: ["#a6ff3d", "#ffffff"], count: 18, speed: 340, life: 0.45 });
        Sound.clip("power", 0.8);

      } else if (it.type === "shield") {
        shield = true;
        Pop.show("bonus", { word: "Shield", at: "upperLeft" });
        Fx.ring(x, y, { from: 20, to: 120, color: "#8ffff2", width: 6, life: 0.4 });
        Sound.clip("power", 0.7, 1.22);

      } else if (it.type === "magnet") {
        magnetT = T.magnetTime;
        Pop.show("bonus", { word: "Magnet", at: "upperLeft" });
        Fx.ring(x, y, { from: 20, to: 150, color: "#ffd43b", width: 6, life: 0.45 });
        Sound.clip("magnet", 1);

      } else if (it.type === "ghost") {
        ghostT = T.ghostTime;
        Pop.show("bonus", { word: "Ghost", at: "upperLeft" });
        Fx.ring(x, y, { from: 20, to: 150, color: "#dfe6ff", width: 6, life: 0.45 });
        Sound.clip("ghost", 0.8);

      } else if (it.type === "slow") {
        // back to the speed the level opened on: the ramp starts over
        rampT = 0;
        Pop.show("bonus", { word: "Slow down", at: "upperLeft" });
        Overlay.vignette("rgba(120,200,255,.75)", 1, 520);
        Fx.ring(x, y, { from: 20, to: 170, color: "#8fd0ff", width: 6, life: 0.5 });
        Sound.clip("slow", 1, 0.5);

      } else if (it.type === "void") {
        // a ghost drifts through it; a shield takes it whole — score and chain
        if (ghostT > 0) return;
        if (shield) { shieldDown(); return; }
        g = Math.min(70 * mult, pick);
        pick -= g;
        chain = 0;
        Pop.show("alert", { word: "-" + g, sub: "Combo lost", cls: "pop-drain" });
        Fx.shake(7, 0.2);
        Fx.burst(x, y, { color: ["#a24bff", "#2b003f"], count: 16, speed: 300, life: 0.5 });
        Sound.clip("void", 0.4);

      } else {                                            // mine, or a blinking one awake
        crash();
      }
    }

    // The shield takes a hit WHOLE: no life, no score, no chain, no speed.
    function shieldDown() {
      shield = false; invT = 0.8;
      Fx.ring(arrowX, arrowY, { from: 18, to: 160, color: "#8ffff2", width: 7, life: 0.4 });
      Fx.shake(9, 0.24); Fx.flash("#8ffff2", 0.3);
      Pop.show("alert", { word: "Shield down" });
      Sound.clip("crash", 0.5, 1.45);        // the same impact, shrugged off
    }

    function crash() {
      var x = arrowX, y = arrowY;
      if (invT > 0 || falling) return;                    // still blinking: a free pass
      if (ghostT > 0) {                                   // a ghost passes through
        Fx.ring(x, y, { from: 14, to: 110, color: "#dfe6ff", width: 4, life: 0.3 });
        return;
      }
      if (shield) { shieldDown(); return; }
      chain = 0;
      Fx.burst(x, y, { color: ["#ff2d55", "#ffd43b", "#ffffff"], count: 26, speed: 460, life: 0.55, size: 6 });
      Fx.ring(x, y, { from: 18, to: 190, color: "#ff2d55", width: 8, life: 0.42 });

      lives--;
      rampT = 0;                    // a life lost sets the run back to the level's opening speed
      drawLives();
      Fx.shake(17, 0.4); Fx.flash("#ff2d55", 0.45); Fx.freeze(0.06);
      Overlay.vignette("rgba(255,45,85,.9)", 1, 620);
      Sound.clip("crash", 0.9, 1.2);

      if (lives <= 0) { die(); return; }
      invT = T.invTime;
      Pop.show("streak", { word: lives === 1 ? Lang.t("Last life") : Lang.t("Crash!") });
    }

    /* Crossing a pair of mines through the one open rope is a skill beat, so it
       pays: without a reward the player only ever learns what NOT to do. */
    function checkGates() {
      var i, g, gain;
      for (i = gates.length - 1; i >= 0; i--) {
        g = gates[i];
        if (g.p < camP - 400) { gates.splice(i, 1); continue; }
        if (g.p > camP || g.p <= prevP) continue;      // not crossed this frame
        gates.splice(i, 1);
        if (lane !== g.free || invT > 0) continue;     // took the hit instead
        gain = 60 * mult;
        gainScore(gain);
        Fx.ring(arrowX, arrowY, { from: 26, to: 170, color: "#ffffff", width: 5, life: 0.36 });
        HUD.punch("#ffffff");
        Sound.clip("chain", 0.4, 1.28);
      }
    }

    /* ====================================================================
       THE JUMP, THE FALL AND THE SPRINGBOARD
       ==================================================================== */
    /* The jump is a stretch of PROGRESS in the air, from `jumpP`: the arrow
       follows its rope's x the whole way (a hop mid-air is allowed) and only
       the ground is out of reach — a hole, a laser and the jump's own gems
       are what it changes. Mines still stand too tall to clear. */
    function airborne() { return jumpP > -1e8 && camP - jumpP < T.jumpLen; }
    function jumpH() { return airborne() ? Math.sin(Math.PI * (camP - jumpP) / T.jumpLen) : 0; }
    function jump() {
      if (falling || airborne()) return;
      jumpP = camP;
      Sound.clip("jump", 0.7);
      Fx.burst(arrowX, arrowY + 10, { color: [paths[lane].color, "#ffffff"], count: 8, speed: 200,
                                      life: 0.3, angle: Math.PI / 2, spread: 1.2 });
    }
    // Back on the ground: a puff where it lands.
    function checkLanding() {
      if (wasAir && !airborne() && !falling) {
        Fx.ring(arrowX, arrowY, { from: 10, to: 60, color: paths[lane].color, width: 4, life: 0.22 });
      }
      wasAir = airborne();
    }

    /* A springboard throws the arrow onto the next rope on its side, in the
       air — the same arc as a jump, so it also clears what it lands beside. */
    function padThrow(it) {
      jumpP = camP; wasAir = true;
      switchLane(it.dir, true);
      Sound.clip("pad", 0.8);
      Fx.ring(arrowX, arrowY, { from: 16, to: 90, color: "#ffffff", width: 5, life: 0.26 });
    }

    /* A HOLE under a grounded arrow is a fall — after `coyote` seconds, so a
       jump or a hop given a hair late still counts. Only the jump saves you:
       the shield and the ghost do not hold anyone up. */
    function checkHoles(dt) {
      var i, it, over = null;
      if (falling) return;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (it.type === "break" && it.path === lane && camP >= it.p && camP <= it.p + it.len) { over = it; break; }
      }
      if (!over || airborne()) { edgeT = 0; return; }
      edgeT += dt;
      if (edgeT > T.coyote) { edgeT = 0; fall(over.coach); }
    }
    // `free`: down the coach's own hole, which costs no life.
    function fall(free) {
      falling = true; fallT = 0; fallFree = !!free;
      fallX = arrowX; fallP = camP + (anchorY - arrowY); fallAng = arrowAng;
      chain = 0;
      Sound.clip("fall", 1, 0.7);
      Fx.burst(arrowX, arrowY, { color: [paths[lane].color, "#ffffff"], count: 14, speed: 160, life: 0.5 });
      Fx.shake(6, 0.25);
    }
    // The fall is over: a life gone, and the arrow set back on the nearest
    // rope that has ground under it, blinking.
    function land() {
      var i, best = -1, bd = 1e9, d, ok, j, it;
      falling = false;
      rampT = 0;                    // ...and so does a fall
      if (!fallFree) {
        lives--;
        drawLives();
        Overlay.vignette("rgba(255,45,85,.85)", 1, 560);
        if (lives <= 0) { die(); return; }
      }
      for (i = 0; i < 3; i++) {
        ok = true;
        for (j = 0; j < items.length; j++) {
          it = items[j];
          if (it.type === "break" && it.path === i && camP >= it.p - 40 && camP <= it.p + it.len) ok = false;
        }
        d = Math.abs(pathX(i, camP) - fallX);
        if (ok && d < bd) { bd = d; best = i; }
      }
      lane = prevLane = best < 0 ? lane : best;
      switchT = 1; invT = T.invTime;
      Fx.ring(pathX(lane, camP), anchorY, { from: 16, to: 120, color: paths[lane].color, width: 6, life: 0.4 });
      Pop.show("streak", { word: lives === 1 && !fallFree ? Lang.t("Last life") : Lang.t("Fell!") });
    }

    /* ====================================================================
       LOOPS — flying a whole figure is the run's showpiece
       ==================================================================== */
    /* A figure eight and a spiral are several lobes chained on one rope, and only
       the last one carries a `tag`: that is how a two-lobe figure pays once, for
       the whole trick, instead of twice for half of it. Leaving the rope part way
       drops the figure with no reward — flying it is the point. */
    function checkLoop() {
      var s = pathSeg(paths[lane], camP), g;
      if (s.k === 3 && camP > s.p0 + 6 && camP < s.p1) { loopSeg = s; return; }
      if (!loopSeg) return;
      if (camP >= loopSeg.p1 && loopSeg.tag) {
        g = 150 * loopSeg.n * mult;
        loops += loopSeg.n; gainScore(g);
        Pop.show("score", { word: loopSeg.tag, sub: "+" + g });
        Fx.ring(arrowX, arrowY, { from: 20, to: 200, color: "#ffd43b", width: 7, life: 0.45 });
        Fx.burst(arrowX, arrowY, { color: ["#ffd43b", "#ffffff"], count: 22, speed: 400, life: 0.5 });
        HUD.punch("#ffd43b");
        if (loopSeg.n > 1) Sound.clip("loop", 0.1, 0.9);
        else Sound.clip("loop", 0.1);
      }
      loopSeg = null;                                     // paid, or bailed out
    }

    /* ====================================================================
       INPUT — a swipe, or a tap on either side of the arrow
       ==================================================================== */
    var gest = null;

    function switchLane(dir, forced) {
      var curX, i, x, d, bi = -1, bd = 1e9;
      if (falling || (switchLock > 0 && !forced)) return;
      curX = pathX(lane, camP);
      for (i = 0; i < 3; i++) {
        if (i === lane) continue;
        x = pathX(i, camP);
        d = (x - curX) * dir;                             // > 0 = in the swipe direction
        if (d > 12 && d < bd) { bd = d; bi = i; }
      }
      if (bi < 0) {                                       // nothing that way: nudge
        Fx.shake(3, 0.1);
        Sound.clip("swipe", 0.3, 0.62);        // the flick, muffled: nothing there
        return;
      }
      prevLane = lane; lane = bi;
      switchT = 0; switchDir = dir; switchLock = T.switchLock;
      Fx.burst(arrowX, arrowY, { color: [paths[prevLane].color, "#ffffff"], count: 9,
                                 speed: 260, life: 0.3, angle: dir > 0 ? Math.PI : 0, spread: 1.7 });
      Fx.ring(arrowX, arrowY, { from: 14, to: 66, color: paths[lane].color, width: 4, life: 0.24 });
      if (dir > 0) Sound.clip("swipe", 0.6, 1.08);   // pitch tells the direction
      else Sound.clip("swipe", 0.6, 0.93);
    }

    /* A flick UP is the jump; a flick sideways is a hop. Up wins only when it
       clearly is up (1.2 times the sideways travel), so a sloppy sideways
       flick is never read as a jump. */
    function isUp(dx, dy) { return -dy > T.swipeMin && -dy > Math.abs(dx) * 1.2; }
    function onDown(p) { gest = { x: p.x, y: p.y, done: false }; }
    function onMove(p) {
      if (!gest || gest.done) return;
      var dx = p.x - gest.x, dy = p.y - gest.y;
      if (isUp(dx, dy)) { gest.done = true; jump(); return; }
      if (Math.abs(dx) > T.swipeMin) { gest.done = true; switchLane(dx > 0 ? 1 : -1); }
    }
    function onUp(p) {
      if (!gest) return;
      if (!gest.done) {
        var dx = p.x - gest.x, dy = p.y - gest.y;
        // A short gesture is a tap: on the arrow it is the jump, beside it
        // it means "go to the side I tapped".
        if (isUp(dx, dy)) jump();
        else if (Math.abs(dx) > T.swipeMin) switchLane(dx > 0 ? 1 : -1);
        else if (Math.abs(p.x - arrowX) < T.tapJump && Math.abs(p.y - arrowY) < T.tapJump * 1.5) jump();
        else switchLane(p.x >= arrowX ? 1 : -1);
      }
      gest = null;
    }

    /* ====================================================================
       FRAME
       ==================================================================== */
    function reset() {
      var i;
      coachHoles = 0;
      best = Store.get("bestScore", 0);
      metrics();
      buildDots();
      /* THE BED: the biome's window of the track. Asking for the section
         already playing does nothing, so a replay never restarts it. Without a
         level (the playable, a free round, the endless run) the bed is the
         whole of what the build ships — the playable embeds only Neon's. The
         endless run plays the section of the biome it is showing. */
      Music.play(CONFIG.level || endlessNow ? BIO.music : null);
      paintPalette();
      elecOn = RULES.indexOf("elec") >= 0; elec = null; elecWait = CONFIG.rule.elec.gap[1];
      flashT = 0; flashIn = 3; bolt = null; deco = [];
      jumpP = -1e9; wasAir = false; edgeT = 0; falling = false; fallT = 0;
      magnetT = 0; ghostT = 0; rampT = 0;

      camP = 0; prevP = 0; runT = 0; speed = T.speedMin;
      score = 0; pick = 0; gems = 0; chain = 0; bestChain = 0; loops = 0;
      // the endless run is ONE life, whatever the level map's lerp left in T.lives
      maxLives = endlessNow ? 1 : T.lives;
      endNext = CONFIG.endless.biomeM;
      lives = maxLives; shield = false; mult = 1; multT = 0; invT = 0;
      dist = 0; distShown = 0; distT = 0;
      lane = 1; prevLane = 1; switchT = 1; switchDir = 0; switchLock = 0;
      loopSeg = null; gest = null; lastPop = -1;
      items = []; trail = []; gates = [];
      // the opening second stays empty: at this speed an item at 560 would be on
      // the arrow before the player has read the three ropes
      nextItemP = 760; lastHazardP = 0; lastPairP = 0; nextMile = T.mileStep;

      // the run opens with the three ropes parked on the grid, dead straight, so
      // the first second says "three lanes, pick one" and nothing else
      sway = 0; onGrid = true; slotRope = [0, 1, 2]; genP = 340; wantRails = false; pendingRule = null;
      curX = [slotX(0), slotX(1), slotX(2)];
      paths = [];
      for (i = 0; i < 3; i++) {
        paths.push({ idx: i, color: BIO.ropes[i],
                     segs: [{ k: 0, p0: -800, p1: 340, x: curX[i], step: T.dot }] });
      }
      buildAll(T.ahead);
      pMin = anchorY - view.h - 220; pMax = anchorY + 220;

      arrowX = curX[1]; arrowY = anchorY; arrowAng = -Math.PI / 2;
      HUD.setScoreNow(0);
      HUD.setLeft("0 m", "Dist");
      drawLives();
      Fx.reset();
    }

    /* The callouts burn in the colour of the rope that earned them, and the
       ropes are the biome's: the SKIN reads --rp0..2 (fill), --rg0..2 (glow)
       and --ri0..2 (ink), defaulting to Neon's own three. */
    function paintPalette() {
      var st = document.documentElement.style, i, c;
      for (i = 0; i < 3; i++) {
        c = BIO.ropes[i];
        st.setProperty("--rp" + i, c);
        st.setProperty("--rg" + i, rgba(c, 0.75));
        st.setProperty("--ri" + i, shade(c, 0.85));
      }
    }
    // `hex` taken `k` of the way to black, as a hex colour.
    function shade(hex, k) {
      var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      r = Math.round(r * (1 - k)); g = Math.round(g * (1 - k)); b = Math.round(b * (1 - k));
      return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    }

    /* The endless run's biome change: the look and the bed only — the hazards
       never depended on it there. The ropes are recoloured in place (they are
       told apart by colour and every triad is distinct, so the swap is clean),
       the ground and sky are rebuilt, and the bed crossfades to the biome's own
       window. `live` is the change in the middle of the run: it is announced. */
    function setBiome(i, live) {
      var k;
      BIO = CONFIG.biomes[i]; endBio = i;
      if (!live) return;
      for (k = 0; k < 3; k++) paths[k].color = BIO.ropes[k];
      buildDots(); metrics(); paintPalette();
      flashT = 0; bolt = null; deco = [];
      Music.play(BIO.music);
      Overlay.vignette(rgba(BIO.ropes[0], 0.75), 1, 600);
      Notify.say(BIO.name, { icon: "sparkles" });
    }

    function drawLives() {
      var s = "", i;
      for (i = 0; i < maxLives; i++) s += i < lives ? "♥" : "·";
      // the lone life of the endless run is not a warning, it is the rule
      HUD.setRight(s, "Lives", lives <= 1 && !endlessNow ? "warn" : "");
    }

    function updateArrow() {
      var e = ease(switchT), x, y, ang;
      pathPoint(paths[lane], camP, pa);
      x = pa.x; y = pa.y;
      if (switchT < 1) {
        pathPoint(paths[prevLane], camP, pb);
        x = pb.x + (pa.x - pb.x) * e;
        y = pb.y + (pa.y - pb.y) * e;
      }
      // heading = the tangent of the rope, in screen space (y is flipped)
      pathPoint(paths[lane], camP + 7, pb);
      pathPoint(paths[lane], camP - 7, pc);
      ang = Math.atan2(-(pb.y - pc.y), pb.x - pc.x);
      if (switchT < 1) ang += switchDir * 0.5 * Math.sin(Math.PI * switchT);   // lean into the hop
      arrowX = x; arrowY = sy(y); arrowAng = ang;

      trail.push({ x: x, y: y });
      if (trail.length > 18) trail.shift();
    }

    /* A comet's progress runs BACKWARDS, towards the camera: when it reaches
       the arrow's line it either finds the arrow on its rope or slides past. */
    function moveComets(dt) {
      var i, it;
      for (i = items.length - 1; i >= 0; i--) {
        it = items[i];
        if (it.type !== "comet") continue;
        it.p -= it.v * dt;
        if (it.p < camP - 400) { items.splice(i, 1); continue; }
        if (!it.hit && it.p <= camP) { it.hit = true; if (it.path === lane) crash(); }
      }
    }

    /* FUSION's rule: ONE ROPE GOES LIVE. It is scheduled in PROGRESS, like
       every hazard — `p0` where it goes live, `p1` where it dies — so the
       spawner can keep the way out open: an event only starts when the two
       other ropes are clear of hazards over the whole live stretch and the
       ropes are not crossing where the hop off it has to be given, and while
       it runs no new hazard is placed there (`elecBlocks`). One crash per
       event: after it the arrow blinks and has time to leave. */
    function elecBlocks(p) { return !!elec && p > elec.p0 - 200 && p < elec.p1 + 100; }
    function hazardOn(r, from, stop) {
      var i, it;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (!isHazard(it) || it.type === "laser" || it.type === "comet") continue;
        if (it.p + (it.len || 0) < from || it.p > stop) continue;
        if (it.type === "pendulum" || it.path !== r) return true;   // a pendulum always spans another rope
      }
      return false;
    }
    function updateElec(dt) {
      var C = CONFIG.rule.elec, w0, w1, order, i;
      if (!elecOn || Coach.active()) return;
      if (elec) {
        if (camP > elec.p1) { elec = null; elecWait = Rand.range(C.gap[0], C.gap[1]); return; }
        if (!elec.live && camP >= elec.p0) {
          elec.live = true; elec.liveT = 0;
          Sound.clip("zap", 0.7);
          Fx.shake(6, 0.25); Fx.flash("#bfe9ff", 0.18);
        }
        if (elec.live) elec.liveT += dt;
        if (elec.live && elec.liveT > C.grace && !elec.hit && lane === elec.rope && !airborne() && invT <= 0) {
          elec.hit = true;
          crash();
        }
        return;
      }
      elecWait -= dt;
      if (elecWait > 0) return;
      w0 = camP + speed * C.warn;
      w1 = w0 + speed * C.live * 1.1;
      if (!calm(w0 - lead(), w0 + 100)) return;           // not where the hop off is given: next frame
      order = Rand.chance(0.55) ? [lane, (lane + 1) % 3, (lane + 2) % 3] : [(lane + 1) % 3, (lane + 2) % 3, lane];
      for (i = 0; i < 3; i++) {
        if (hazardOn(order[i], w0 - 200, w1 + 100)) continue;
        elec = { rope: order[i], start: camP, p0: w0, p1: w1, live: false, liveT: 0, hit: false };
        met("elec");
        Sound.clip("zap", 0.3, 1.2);
        return;
      }
    }

    // The storm's lightning and the comets' own sky: decoration on a timer.
    function updateSky(dt) {
      var i, d, sp, x, y;
      if (BIO.sky === "rain") {
        flashT = Math.max(0, flashT - dt);
        flashIn -= dt;
        if (flashIn <= 0) {
          flashIn = Rand.range(3, 7); flashT = 0.38; bolt = [];
          x = Rand.range(120, view.w - 120); y = -20;
          while (y < view.h * Rand.range(0.3, 0.5)) { bolt.push(x, y); y += Rand.range(40, 80); x += Rand.range(-46, 46); }
        }
      } else if (BIO.sky === "comets") {
        for (i = deco.length - 1; i >= 0; i--) {
          d = deco[i]; d.x += d.vx * dt; d.y += d.vy * dt;
          if (d.y > view.h + 200 || d.x < -300) deco.splice(i, 1);
        }
        if (deco.length < 2 && Rand.chance(dt * 0.9)) {
          sp = Rand.range(520, 900);
          deco.push({ x: Rand.range(300, view.w + 180), y: Rand.range(-160, view.h * 0.3),
                      vx: -sp * 0.62, vy: sp * 0.78, len: Rand.range(160, 260) });
        }
      }
    }

    function update(dt) {
      var m;
      if (Coach.active() && Coach.step() === 1) coachHole();
      runT += dt; rampT += dt;
      speed = T.speedMin + (T.speedMax - T.speedMin) * Math.min(1, rampT / T.ramp);
      if (endlessNow) {
        /* No finish: past its usual top the scroll keeps climbing, off the
           run's own clock rather than rampT, so a "slow" pickup still brings
           the speed back but never the climb — the run always ends. */
        speed += CONFIG.endless.climb * Math.max(0, runT - T.ramp);
        STEP = diff();                  // the rules' tempo (comets, swings, blinks) hardens with the distance
      }
      if (falling) speed *= 0.35;                         // the world holds its breath over the fall
      prevP = camP;
      camP += speed * dt;

      // the visible progress window, plus a margin for the loops' wander
      pMin = camP + anchorY - view.h - 220;
      pMax = camP + anchorY + 220;

      buildAll(camP + T.ahead);
      spawnItems(camP + T.ahead - 120);

      if (switchT < 1) switchT = Math.min(1, switchT + dt / T.switchTime);
      if (switchLock > 0) switchLock -= dt;
      if (invT > 0) invT -= dt;
      if (multT > 0) {
        multT -= dt;
        if (multT <= 0) mult = 1;
      }
      /* Only the ghost running out is said: mines bite again, which changes
         what the player must do now. The x2 and the magnet just stop. */
      if (magnetT > 0) magnetT -= dt;
      if (ghostT > 0)  { ghostT -= dt;  if (ghostT <= 0)  Notify.say("Ghost over", { icon: "hourglass", guide: "ghost" }); }

      updateSky(dt);
      if (falling) {                                      // nothing touches an arrow in the void
        fallT += dt;
        moveComets(dt);
        if (fallT >= T.fallTime) land();
      } else {
        updateArrow();
        checkLanding();
        moveComets(dt);
        resolveItems();
        checkHoles(dt);
        checkGates();
        checkLoop();
        updateElec(dt);
      }

      dist = camP / T.pxPerM;
      score = pick + Math.floor(dist);
      HUD.setScore(score);

      distT -= dt;
      m = Math.floor(dist);
      if (distT <= 0 && m !== distShown) { distShown = m; distT = 0.14; HUD.setLeft(m + " m", "Dist"); }

      if (endlessNow && dist >= endNext) { endNext += CONFIG.endless.biomeM; setBiome((endBio + 1) % CONFIG.biomes.length, true); }

      if (dist >= nextMile) {
        nextMile += T.mileStep;
        // the run speeding up is felt, not said: a glow and a sound
        Overlay.vignette(rgba(paths[lane].color, 0.75), 1, 420);
        Sound.clip("chain", 0.4, 1.15);
      }
    }

    function die() {
      var d = Math.floor(dist), sc = pick + d;
      // Scaled with the scroll speed: the same run earns the same stars it used
      // to, it just gets there sooner.
      var st = sc >= 4700 ? 3 : sc >= 2200 ? 2 : 1;
      endRound({
        title: st === 3 ? Lang.t("Legend run!") : st === 2 ? Lang.t("Great run!") : CONFIG.copy.gameOver,
        variant: st === 3 ? "perfect" : st === 2 ? "win" : "",
        score: sc,
        // A level's objective is a distance: the metres, not the metres plus
        // the gems picked up along them (web target only — see levelProgress).
        levelScore: d,
        stars: st,
        rows: [
          { label: "Distance (m)", value: d },
          { label: "Gems", value: gems },
          { label: "Best combo", value: bestChain, grade: "accent" },
          { label: "Best score", value: Math.max(sc, best), grade: "gold" }
        ]
      });
    }

    /* ====================================================================
       RENDER
       ==================================================================== */

    // One sprite per rope colour: the glow and the core in a single draw, so a
    // rope costs one drawImage per dot and never touches shadowBlur. A biome's
    // `dot` is a filled dot or a hollow ring — the same cost either way.
    function dotSprite(color, hot, kind) {
      var s = hot ? 46 : 38, c = document.createElement("canvas"), k, h = s * 0.5, g;
      c.width = s; c.height = s;
      k = c.getContext("2d");
      g = k.createRadialGradient(h, h, 0, h, h, h);
      g.addColorStop(0, rgba(color, hot ? 0.55 : 0.26));
      g.addColorStop(0.45, rgba(color, hot ? 0.2 : 0.08));
      g.addColorStop(1, rgba(color, 0));
      k.fillStyle = g; k.fillRect(0, 0, s, s);
      if (kind === "ring") {
        k.strokeStyle = color; k.lineWidth = hot ? 3.6 : 3;
        k.beginPath(); k.arc(h, h, hot ? 8.5 : 6.5, 0, TAU); k.stroke();
        if (hot) { k.fillStyle = "#ffffff"; k.beginPath(); k.arc(h, h, 2.6, 0, TAU); k.fill(); }
        return c;
      }
      k.fillStyle = color;
      k.beginPath(); k.arc(h, h, hot ? 7.5 : 5.2, 0, TAU); k.fill();
      if (hot) {
        k.fillStyle = "rgba(255,255,255,.92)";
        k.beginPath(); k.arc(h, h, 3.4, 0, TAU); k.fill();
      }
      return c;
    }
    // Rebuilt when the biome changes, never once per round.
    function buildDots() {
      var i, key = BIO.key + BIO.dot;
      if (key === dotKey) return;
      for (i = 0; i < dotDim.length; i++) { freeCanvas(dotDim[i]); freeCanvas(dotHot[i]); }
      dotDim = []; dotHot = []; dotKey = key;
      for (i = 0; i < 3; i++) {
        dotDim.push(dotSprite(BIO.ropes[i], false, BIO.dot));
        dotHot.push(dotSprite(BIO.ropes[i], true, BIO.dot));
      }
    }

    function metrics() {
      var g = BIO.ground;
      anchorY = Layout.bottom - T.anchorUp;
      bgGrad = ctx.createRadialGradient(view.w * 0.5, view.h * 0.3, 40, view.w * 0.5, view.h * 0.42, view.h * 0.95);
      bgGrad.addColorStop(0, g[0]);
      bgGrad.addColorStop(0.55, g[1]);
      bgGrad.addColorStop(1, g[2]);
      glowGrad = null;
      if (BIO.glow) {
        glowGrad = ctx.createRadialGradient(view.w * 0.5, view.h * 1.08, 20, view.w * 0.5, view.h * 1.08, view.h * 0.75);
        glowGrad.addColorStop(0, rgba(BIO.glow[0], BIO.glow[1]));
        glowGrad.addColorStop(1, rgba(BIO.glow[0], 0));
      }
      // the prism's light beam, built once in its own frame and drawn rotated
      beamGrad = ctx.createLinearGradient(-90, 0, 90, 0);
      beamGrad.addColorStop(0, rgba(BIO.tint, 0));
      beamGrad.addColorStop(0.5, rgba(BIO.tint, 0.07));
      beamGrad.addColorStop(1, rgba(BIO.tint, 0));
      buildSparks();
    }

    /* The sky: what the biome's ground carries. Every field scrolls off camP
       with its own parallax and wraps on the frame height. Neon's is the one
       the game always had — far stars for depth, near streaks for speed. */
    var SKY_COUNT = { stars: 70, shards: 34, rain: 90, comets: 44, embers: 60 };
    function buildSparks() {
      var i, star, n = SKY_COUNT[BIO.sky] || 70;
      sparks = [];
      for (i = 0; i < n; i++) {
        star = i < n * 0.68;
        sparks.push({
          x: Rand.range(0, view.w),
          y: Rand.range(0, view.h + 80),
          w: star ? Rand.range(2, 3.4) : 2,
          h: star ? Rand.range(2, 3.4) : Rand.range(40, 110),
          par: star ? Rand.range(0.16, 0.42) : Rand.range(0.85, 1.3),
          a: star ? Rand.range(0.25, 0.6) : Rand.range(0.06, 0.14),
          // prism shards keep out of red, violet and pink — the hazards' hues
          hue: Rand.pick([Rand.range(40, 70), Rand.range(120, 170), Rand.range(185, 250)]),
          r: Rand.range(5, 13), rot: Rand.range(0, TAU), spin: Rand.range(-0.8, 0.8),
          v: Rand.range(900, 1500), len: Rand.range(30, 70),
          rise: Rand.range(60, 150), ph: Rand.range(0, TAU), f: Rand.range(4, 11)
        });
      }
    }

    function drawSparks() {
      var span = view.h + 80, i, s, y, x, k, sky = BIO.sky;
      if (glowGrad) { ctx.fillStyle = glowGrad; ctx.fillRect(0, 0, view.w, view.h); }
      if (sky === "stars" || sky === "comets") {
        ctx.fillStyle = BIO.tint;
        for (i = 0; i < sparks.length; i++) {
          s = sparks[i];
          if (sky === "comets" && s.h > 4) continue;          // a still sky: no speed streaks
          y = (s.y + camP * s.par) % span;
          if (y < 0) y += span;
          ctx.globalAlpha = s.a;
          ctx.fillRect(s.x, y - 40, s.w, s.h);
        }
        if (sky === "comets") drawDecoComets();
      } else if (sky === "shards") {
        ctx.fillStyle = beamGrad;
        for (i = 0; i < 3; i++) {
          ctx.save();
          ctx.translate(((i * 290 + runT * 14) % (view.w + 500)) - 250, view.h * 0.5);
          ctx.rotate(-0.36);
          ctx.fillRect(-90, -view.h, 180, view.h * 2);
          ctx.restore();
        }
        for (i = 0; i < sparks.length; i++) {
          s = sparks[i];
          y = (s.y + camP * s.par * 0.6) % span;
          if (y < 0) y += span;
          ctx.save(); ctx.translate(s.x, y - 40); ctx.rotate(s.rot + runT * s.spin);
          ctx.globalAlpha = s.a * 0.7;
          ctx.fillStyle = "hsl(" + Math.round(s.hue) + ",90%,72%)";
          ctx.beginPath(); ctx.moveTo(0, -s.r); ctx.lineTo(s.r * 0.4, 0); ctx.lineTo(0, s.r); ctx.lineTo(-s.r * 0.4, 0);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      } else if (sky === "rain") {
        if (flashT > 0) {
          k = flashT / 0.38;
          ctx.globalAlpha = 0.1 * k; ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, view.w, view.h);
          if (bolt) {
            ctx.strokeStyle = BIO.tint; ctx.lineJoin = "round"; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(bolt[0], bolt[1]);
            for (i = 2; i < bolt.length; i += 2) ctx.lineTo(bolt[i], bolt[i + 1]);
            ctx.globalAlpha = 0.12 * k; ctx.lineWidth = 14; ctx.stroke();
            ctx.globalAlpha = 0.5 * k; ctx.lineWidth = 4; ctx.stroke();
          }
        }
        // one path for the whole shower: a stroke per drop would be ninety
        ctx.strokeStyle = BIO.tint; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.globalAlpha = 0.2;
        ctx.beginPath();
        for (i = 0; i < sparks.length; i++) {
          s = sparks[i];
          y = (s.y + camP * s.par * 0.5 + runT * s.v * 0.5) % span;
          if (y < 0) y += span;
          ctx.moveTo(s.x, y - 40); ctx.lineTo(s.x - s.len * 0.22, y - 40 + s.len);
        }
        ctx.stroke();
      } else if (sky === "embers") {
        ctx.fillStyle = BIO.tint;
        for (i = 0; i < sparks.length; i++) {
          s = sparks[i];
          y = (s.y + camP * 0.12 - runT * s.rise) % span;
          if (y < 0) y += span;
          x = s.x + Math.sin(runT * 1.3 + s.ph) * 14;
          ctx.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(runT * s.f + s.ph));
          ctx.beginPath(); ctx.arc(x, y - 40, s.w * 0.8, 0, TAU); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    // Far comets crossing the comets' sky: thin, pale and diagonal, so they are
    // never read as the red ones sliding down the ropes.
    function drawDecoComets() {
      var i, d, g, tx, ty;
      ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (i = 0; i < deco.length; i++) {
        d = deco[i]; tx = d.x + 0.62 * d.len; ty = d.y - 0.78 * d.len;
        g = ctx.createLinearGradient(d.x, d.y, tx, ty);
        g.addColorStop(0, rgba(BIO.tint, 0.75)); g.addColorStop(1, rgba(BIO.tint, 0));
        ctx.strokeStyle = g;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(tx, ty); ctx.stroke();
      }
    }

    function drawPath(path, hot) {
      var sprite = hot ? dotHot[path.idx] : dotDim[path.idx];
      var segs = path.segs, half = sprite.width * 0.5, i, s, k, k0, k1, p, y, j, brk = null;
      // a broken stretch of this rope draws nothing: the gap IS the hazard
      for (i = 0; i < items.length; i++) {
        if (items[i].type === "break" && items[i].path === path.idx) (brk || (brk = [])).push(items[i]);
      }
      for (i = 0; i < segs.length; i++) {
        s = segs[i];
        if (s.p1 < pMin || s.p0 > pMax) continue;
        k0 = Math.max(0, Math.floor((pMin - s.p0) / s.step));
        k1 = Math.ceil((Math.min(pMax, s.p1) - s.p0) / s.step);
        for (k = k0; k <= k1; k++) {
          p = s.p0 + k * s.step;
          if (p > s.p1) break;
          if (brk) {
            for (j = 0; j < brk.length; j++) if (p >= brk[j].p && p <= brk[j].p + brk[j].len) break;
            if (j < brk.length) continue;
          }
          segEval(s, p, pp);
          y = sy(pp.y);
          if (y < -40 || y > view.h + 40) continue;
          ctx.drawImage(sprite, pp.x - half, y - half);
        }
      }
    }

    /* A soft glow behind a pickup. A radial gradient, not stacked flat discs:
       a hard-edged disc over the dark background reads as a muddy plate rather
       than as light. Only a handful of pickups are ever on screen, so building
       the gradient per draw is cheaper than caching one sprite per colour. */
    function halo(x, y, r, col) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, 0.5));
      g.addColorStop(0.42, rgba(col, 0.16));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    /* A gem. The gradient is built INSIDE the rotated frame, so the shading
       spins with the stone (a free glint) instead of being dragged out of the
       shape by the transform. */
    function diamond(x, y, r, rot, top, mid, bot, ink) {
      var g;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, top);
      if (mid) g.addColorStop(0.5, mid);
      g.addColorStop(1, bot);
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.72, 0);
      ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = Math.max(3.5, r * 0.2); ctx.strokeStyle = ink; ctx.stroke();
      ctx.restore();
    }
    function spiked(x, y, n, ro, ri, fill, ink, rot) {
      var i, a, r;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath();
      for (i = 0; i < n * 2; i++) {
        a = (i / (n * 2)) * TAU;
        r = i % 2 ? ri : ro;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = Math.max(3.5, ro * 0.13); ctx.strokeStyle = ink; ctx.stroke();
      ctx.restore();
    }

    /* Hazards wear NO rope colour. Which rope a mine sits on is told by the grid
       — the columns are a wide, fixed distance apart and the placement rule keeps
       hazards off crossings — so a friendly hue on a mine would buy nothing and
       cost the one thing the item must say instantly: stay away. */
    function drawItem(it, x, y, col) {
      var pu;
      if (it.type === "gem") {
        halo(x, y, 36, col);
        diamond(x, y, 21, runT * 1.6, "#ffffff", null, col, "rgba(4,5,15,.75)");

      } else if (it.type === "star") {
        pu = 1 + Math.sin(runT * 5) * 0.07;
        halo(x, y, 52 * pu, "#ffd43b");
        diamond(x, y, 31 * pu, -runT * 1.2, "#fffbe8", "#ffd43b", "#ff9f1c", "#2b1a00");

      } else if (it.type === "mine") {
        // The loudest thing on screen, and red all the way through: long spikes
        // on a near-black body, turning around a hot core. It is the only item
        // the player MUST read in time, so it is built as a silhouette — seven
        // deep points, so the shape says "do not touch" before the colour does.
        pu = 1 + Math.sin(runT * 7 + it.seed) * 0.09;
        halo(x, y, 66 * pu, "#ff2d55");
        spiked(x, y, 7, 47 * pu, 18, "#2b0410", "#ff2d55", it.seed - runT * 0.85);
        ctx.fillStyle = "#ff2d55";
        ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.8)";
        ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#ffe3ea";
        ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill();

      } else if (it.type === "void") {
        halo(x, y, 54, "#a24bff");
        ctx.fillStyle = "#160a24";
        ctx.beginPath(); ctx.arc(x, y, 31, 0, TAU); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = "#c07bff";
        ctx.beginPath(); ctx.arc(x, y, 31, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#e8ccff";
        ctx.fillRect(x - 16, y - 4, 32, 8);

      } else if (it.type === "x2") {
        halo(x, y, 46, "#a6ff3d");
        ctx.fillStyle = "#0c2a12";
        ctx.beginPath(); ctx.arc(x, y, 28, 0, TAU); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = "#a6ff3d";
        ctx.beginPath(); ctx.arc(x, y, 28, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#eaffd0";
        ctx.font = "900 32px -apple-system,Segoe UI,Roboto,sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("x2", x, y + 1);

      } else if (it.type === "magnet" || it.type === "ghost" || it.type === "slow") {
        // the timed pickups: a badge like the x2's, told apart by its glyph
        pu = it.type === "magnet" ? "#ffc23d" : it.type === "ghost" ? "#dfe6ff" : "#6fc8ff";
        halo(x, y, 46, pu);
        ctx.fillStyle = "#0b0f22";
        ctx.beginPath(); ctx.arc(x, y, 28, 0, TAU); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = pu;
        ctx.beginPath(); ctx.arc(x, y, 28, 0, TAU); ctx.stroke();
        glyph(it.type, x, y, pu);

      } else {                                            // shield
        halo(x, y, 46, "#8ffff2");
        spiked(x, y, 6, 30, 27, "#062229", "#8ffff2", Math.PI / 6);
        ctx.fillStyle = "#d8fffb";
        ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
      }
    }
    /* The three glyphs: a horseshoe magnet, a little ghost, a clock — drawn,
       so each reads as a silhouette at a glance. */
    function glyph(kind, x, y, col) {
      ctx.save(); ctx.translate(x, y);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (kind === "magnet") {
        ctx.strokeStyle = col; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, -2, 11, Math.PI, 0, true); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(-11, -12); ctx.moveTo(11, -2); ctx.lineTo(11, -12); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(-15, -17, 8, 6); ctx.fillRect(7, -17, 8, 6);
      } else if (kind === "ghost") {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, -4, 12, Math.PI, 0);
        ctx.lineTo(12, 13); ctx.lineTo(6, 8); ctx.lineTo(0, 13); ctx.lineTo(-6, 8); ctx.lineTo(-12, 13);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#0b0f22";
        ctx.beginPath(); ctx.arc(-4.5, -4, 2.6, 0, TAU); ctx.arc(4.5, -4, 2.6, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = col; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.moveTo(0, 0); ctx.lineTo(7, 4); ctx.stroke();
      }
      ctx.restore();
    }

    /* A LASER: a beam across the whole frame between two emitters, in the
       hazards' red. Little chevrons stand on it over each rope, pointing UP —
       the beam is read as "jump", never as "move". */
    function drawLaser(it, y) {
      var f = 0.75 + 0.25 * Math.sin(runT * 30 + it.seed), i, x;
      ctx.lineCap = "butt";
      ctx.strokeStyle = rgba("#ff2d55", 0.18 * f); ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
      ctx.strokeStyle = rgba("#ff2d55", 0.95); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
      ctx.strokeStyle = rgba("#ffffff", 0.75 * f); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
      ctx.fillStyle = "#2b0410";
      ctx.fillRect(Layout.left - 22, y - 16, 22, 32); ctx.fillRect(Layout.right, y - 16, 22, 32);
      ctx.strokeStyle = "#ff2d55"; ctx.lineWidth = 3;
      ctx.strokeRect(Layout.left - 22, y - 16, 22, 32); ctx.strokeRect(Layout.right, y - 16, 22, 32);
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.lineCap = "round";
      for (i = 0; i < 3; i++) {
        x = pathX(i, it.p);
        ctx.beginPath(); ctx.moveTo(x - 12, y - 22); ctx.lineTo(x, y - 34); ctx.lineTo(x + 12, y - 22); ctx.stroke();
      }
    }
    /* A SPRINGBOARD: a pad on its rope in the rope's colour, two white
       chevrons pointing where it throws. */
    function drawPad(it, x, y, col) {
      var d = it.dir, k, sq = 1 - 0.12 * Math.max(0, Math.sin(runT * 9 + it.p));
      ctx.save(); ctx.translate(x, y); ctx.scale(1, sq);
      halo(0, 0, 50, col);
      ctx.fillStyle = "#0b0d1c"; ctx.strokeStyle = col; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-36, -20); ctx.lineTo(36, -20); ctx.lineTo(36, 20); ctx.lineTo(-36, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.moveTo(d * (-14 + k * 16) - d * 6, -11); ctx.lineTo(d * (-14 + k * 16) + d * 6, 0); ctx.lineTo(d * (-14 + k * 16) - d * 6, 11);
        ctx.stroke();
      }
      ctx.restore();
    }
    /* A PENDULUM: its track between the two ropes, dashed, a peg on each, and
       the mine riding it — the swing itself is the warning. */
    function drawPendulum(it, y) {
      var xa = pathX(it.path, it.p), xb = pathX(it.b, it.p), mx = pendX(it);
      ctx.strokeStyle = rgba("#ff2d55", 0.4); ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.setLineDash([10, 12]);
      ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#ff2d55";
      ctx.beginPath(); ctx.arc(xa, y, 6, 0, TAU); ctx.arc(xb, y, 6, 0, TAU); ctx.fill();
      drawItem({ type: "mine", seed: it.seed }, mx, y, "#ff2d55");
    }
    /* A BLINKING MINE: awake it is a mine; asleep it is its outline, dim,
       with the arc of the time left before it wakes. */
    function drawBlink(it, x, y) {
      var t = (runT / it.period + it.ph) % 1, on = CONFIG.rule.blinkOn, k;
      if (t < on) { drawItem({ type: "mine", seed: it.seed }, x, y, "#ff2d55"); return; }
      k = (t - on) / (1 - on);                         // 0 -> 1 towards waking
      ctx.save(); ctx.globalAlpha = 0.45;
      spiked(x, y, 7, 40, 18, "rgba(43,4,16,.6)", "rgba(255,45,85,.7)", it.seed);
      ctx.restore();
      ctx.strokeStyle = "#ff2d55"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    }
    // A gem riding the jump's arc: raised over its shadow.
    function drawAirGem(it, x, y, col) {
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath(); ctx.ellipse(x, y + 6, 16, 6, 0, 0, TAU); ctx.fill();
      halo(x, y - T.jumpLift, 34, col);
      diamond(x, y - T.jumpLift, 19, runT * 1.6, "#ffffff", null, col, "rgba(4,5,15,.75)");
    }
    // The torn end of a broken rope: a few sparks, flickering.
    function drawSnap(x, y, seed) {
      var i, a, l, f = Math.floor(runT * 18);
      ctx.lineCap = "round"; ctx.lineWidth = 2.5;
      for (i = 0; i < 4; i++) {
        a = hash(i * 3.7 + f + seed) * TAU; l = 10 + hash(i + f + seed * 2) * 14;
        ctx.strokeStyle = i % 2 ? "#ffffff" : "#ffe9a8";
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
    }
    function hash(n) { var v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }
    /* A comet: the mine's red — every hazard speaks it — with a white-hot head,
       its tail laid back UP its own rope so the rope it rides is never in doubt. */
    function drawComet(it, x, y) {
      var q, k, pu = 1 + Math.sin(runT * 14 + it.seed) * 0.08;
      for (q = 224; q >= 16; q -= 16) {
        pathPoint(paths[it.path], it.p + q, pb);
        k = 1 - q / 240;
        ctx.fillStyle = rgba("#ff2d55", 0.55 * k);
        ctx.beginPath(); ctx.arc(pb.x, sy(pb.y), 4 + 12 * k, 0, TAU); ctx.fill();
      }
      halo(x, y, 58 * pu, "#ff2d55");
      ctx.fillStyle = "#ff2d55"; ctx.beginPath(); ctx.arc(x, y, 19 * pu, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fff4f6"; ctx.beginPath(); ctx.arc(x, y + 3, 10, 0, TAU); ctx.fill();
    }

    /* `plain` draws them outside the round's entrance: the guide's pictures
       paint a scene with this same function and must never wait on Enter. */
    function drawItems(plain) {
      var i, it, y, e;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (it.type === "break") {
          if (it.p + it.len < pMin || it.p > pMax) continue;
          for (e = 0; e < 2; e++) {
            pathPoint(paths[it.path], it.p + e * it.len, pp);
            y = sy(pp.y);
            if (y < -40 || y > view.h + 40) continue;
            if (plain || Enter.begin(pp.x, y)) { drawSnap(pp.x, y, e * 5 + i); if (!plain) Enter.end(); }
          }
          continue;
        }
        if (it.p < pMin || it.p > pMax) continue;
        if (it.type === "laser") {
          y = sy(it.p);
          if (y > -40 && y < view.h + 40 && (plain || Enter.begin(Layout.cx, y))) { drawLaser(it, y); if (!plain) Enter.end(); }
          continue;
        }
        pathPoint(paths[it.path], it.p, pp);
        y = sy(pp.y);
        if (y < -70 || y > view.h + 70) continue;
        if (plain || Enter.begin(pp.x, y)) {
          if (it.type === "comet") drawComet(it, pp.x, y);
          else if (it.type === "pendulum") drawPendulum(it, y);
          else if (it.type === "blink") drawBlink(it, pp.x, y);
          else if (it.type === "pad") drawPad(it, pp.x, y, paths[it.path].color);
          else if (it.air) drawAirGem(it, pp.x, y, paths[it.path].color);
          else drawItem(it, magnetX(it, pp.x), y, paths[it.path].color);
          if (!plain) Enter.end();
        }
      }
    }

    // Under the magnet a gem close ahead drifts towards the arrow's x.
    function magnetX(it, x) {
      var d;
      if (magnetT <= 0 || (it.type !== "gem" && it.type !== "star")) return x;
      d = it.p - camP;
      if (d < 0 || d > 300) return x;
      return x + (arrowX - x) * (1 - d / 300);
    }

    function drawTrail() {
      var n = trail.length, col = paths[lane].color, pass, i, t;
      if (n < 2 || falling) return;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? "#ffffff" : rgba(col, 0.5);
        for (i = 1; i < n; i++) {
          t = i / n;
          ctx.globalAlpha = pass ? t * 0.4 : t * 0.75;
          ctx.lineWidth = (pass ? 5 : 16) * t;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, sy(trail[i - 1].y));
          ctx.lineTo(trail[i].x, sy(trail[i].y));
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    /* The arrow's shape is the biome's. Every one points up (-y) in its own
       frame and fits the chevron's box (about 36 up, 28 down, 34 across), so
       the hop, the lean and the halo need no retuning; each wears the same
       dark contour, because it sits ON a glowing rope and must be cut out of
       it. Chosen in lab/triverse-biomes.html (the Arrows view). */
    function arrowPath(shape) {
      var P, i;
      ctx.beginPath();
      if (shape === "prow") {
        // a beak whose base sits on the ball, so the contour is one line
        ctx.moveTo(0, -38); ctx.lineTo(11.6, -10.3);
        ctx.arc(0, 6, 20, -Math.PI / 2 + 0.62, -Math.PI / 2 - 0.62, false);
      } else {
        P = ARROWS[shape] || ARROWS.chevron;
        ctx.moveTo(P[0], P[1]);
        for (i = 2; i < P.length; i += 2) ctx.lineTo(P[i], P[i + 1]);
      }
      ctx.closePath();
    }
    var ARROWS = {
      chevron: [0, -36, 26, 27, 0, 14, -26, 27],
      trident: [0, -40, 7, -16, 19, -30, 16, 0, 27, 28, 0, 17, -27, 28, -16, 0, -19, -30, -7, -16],
      dart:    [0, -42, 10, -4, 22, 28, 7, 16, 0, 24, -7, 16, -22, 28, -10, -4],
      jet:     [0, -40, 7, -14, 7, -4, 32, 16, 32, 22, 7, 14, 9, 28, 0, 24, -9, 28, -7, 14, -32, 22, -32, 16, -7, -4, -7, -14]
    };

    function drawArrow() {
      var col = paths[lane].color, g, shape = BIO.arrow, h = 0, x, y, ang, sc, al = 1, k;
      if (falling) {
        /* THE FALL: the arrow stays over the hole while it drifts down with
           the world, spinning, shrinking and fading into the dark — the
           player sees WHERE it went and why. */
        k = Math.min(1, fallT / T.fallTime); k = k * k;
        x = fallX; y = sy(fallP); ang = fallAng + k * 7; sc = 1 - 0.85 * k; al = 1 - k;
      } else {
        if (invT > 0 && Math.floor(invT * 14) % 2) return;  // blink while invulnerable
        /* THE JUMP: up off the rope and bigger, over its own shadow left on
           the rope, which is what says how high it is. */
        h = jumpH();
        x = arrowX; y = arrowY - T.jumpLift * h; ang = arrowAng; sc = 1 + 0.45 * h;
        if (h > 0.01) {
          ctx.fillStyle = "rgba(0,0,0," + (0.5 - 0.2 * h).toFixed(3) + ")";
          ctx.beginPath(); ctx.ellipse(arrowX, arrowY + 4, 24 * (1 - 0.35 * h), 9 * (1 - 0.35 * h), 0, 0, TAU); ctx.fill();
        }
        if (ghostT > 0) al = 0.42 + 0.12 * Math.sin(runT * 9);   // a ghost is half there
      }
      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(x, y);
      // the magnet's reach: a dashed ring turning round the arrow
      if (magnetT > 0 && !falling) {
        ctx.save(); ctx.rotate(runT * 2);
        ctx.setLineDash([12, 10]); ctx.lineWidth = 4; ctx.strokeStyle = rgba("#ffc23d", 0.75);
        ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.rotate(ang + Math.PI / 2);                      // the shape points at -y
      ctx.scale(sc, sc);
      // one soft halo, so the cursor stays readable on top of a rope
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, 54);
      g.addColorStop(0, rgba(col, 0.55));
      g.addColorStop(0.4, rgba(col, 0.2));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.fill();
      // the body: white tip, rope-coloured belly, dark contour
      g = ctx.createLinearGradient(0, -40, 0, 28);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.55, col); g.addColorStop(1, "#ffffff");
      arrowPath(shape);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineJoin = "round"; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(3,4,12,.9)"; ctx.stroke();
      // the detail that makes each shape more than a silhouette
      ctx.lineCap = "round";
      if (shape === "trident" || shape === "dart") {
        ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, shape === "trident" ? -30 : -32); ctx.lineTo(0, 10); ctx.stroke();
      } else if (shape === "jet") {
        ctx.fillStyle = "rgba(3,4,12,.75)";
        ctx.beginPath(); ctx.ellipse(0, -16, 3.5, 8, 0, 0, TAU); ctx.fill();
      } else if (shape === "prow") {
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath(); ctx.arc(0, 6, 8.5, 0, TAU); ctx.fill();
      }
      if (shield) {
        ctx.lineWidth = 4; ctx.strokeStyle = rgba("#8ffff2", 0.85);
        ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    /* FUSION's live rope, drawn to be read from the corner of an eye.
       WARNING (harmless): the rope blinks white-hot on a beat that speeds up,
       a pale electric glow swells along all of it, sparks jump off it, and a
       lightning badge stands on the rope at the arrow's line with the time
       left running out round it — the WHERE and the WHEN in one mark.
       LIVE: three jagged arcs crackle along the whole rope over a wide glow,
       forks break off it, and sparks fly. */
    var ELEC = "#bfe9ff";
    function drawElec() {
      var path = paths[elec.rope], live = camP >= elec.p0, f = Math.floor(runT * 20),
          i, n, k, stop = camP + anchorY + 60, from = camP + anchorY - view.h - 60, bx, by;
      if (!live) {
        k = clamp((camP - elec.start) / Math.max(1, elec.p0 - elec.start), 0, 1);
        ropeLine(path, from, stop, 0, 22 + 14 * k, rgba(ELEC, (0.1 + 0.25 * k) * (0.7 + 0.3 * Math.sin(runT * 20))));
        if (Math.floor(runT * (5 + 11 * k)) % 2) drawPath(path, true);
        n = 6 + Math.round(14 * k);
        for (i = 0; i < n; i++) {
          pathPoint(path, from + hash(i * 7.3 + f) * (stop - from), pp);
          spark(pp.x, sy(pp.y), i + f, 0.6 + 0.4 * k, 1 + k);
        }
        // the badge, on the rope at the arrow's line
        pathPoint(path, camP, pp);
        bx = pp.x; by = sy(pp.y) - 92;
        boltBadge(bx, by, 1 - k);
        return;
      }
      ropeLine(path, from, stop, 0, 34, rgba(ELEC, 0.28));
      ropeLine(path, from, stop, 0, 16, rgba(path.color, 0.6));
      for (i = 0; i < 3; i++) ropeLine(path, from, stop, 22 - i * 6, i ? 2.5 : 4.5, i ? rgba(ELEC, 0.9) : "#ffffff", f * 3 + i * 17);
      // forks: short jagged branches leaving the arc
      ctx.strokeStyle = rgba("#ffffff", 0.85); ctx.lineWidth = 2;
      for (i = 0; i < 7; i++) {
        pathPoint(path, from + hash(i * 5.7 + f) * (stop - from), pp);
        fork(pp.x, sy(pp.y), i + f);
      }
      for (i = 0; i < 14; i++) {
        pathPoint(path, from + hash(i * 3.1 + f) * (stop - from), pp);
        spark(pp.x, sy(pp.y), i * 2 + f, 1, 1.6);
      }
    }
    // A line along the rope, jagged by `jit` px (0: smooth), re-rolled with `seed`.
    function ropeLine(path, from, stop, jit, w, col, seed) {
      var q, first = true, x;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath();
      for (q = from; q <= stop; q += jit ? 22 : 30) {
        pathPoint(path, q, pp);
        x = pp.x + (jit ? (hash(q * 0.013 + (seed || 0)) - 0.5) * jit : 0);
        if (first) { ctx.moveTo(x, sy(pp.y)); first = false; } else ctx.lineTo(x, sy(pp.y));
      }
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    }
    function fork(x, y, seed) {
      var i, a = (hash(seed * 2.1) - 0.5) * 2.4 + (hash(seed) < 0.5 ? 0 : Math.PI);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (i = 1; i <= 3; i++) {
        x += Math.cos(a) * 12; y += Math.sin(a) * 12;
        a += (hash(seed + i * 1.3) - 0.5) * 1.4;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // A small spark: three short strokes, white and pale gold, flickering.
    function spark(x, y, seed, a, size) {
      var i, an, l, s = size || 1;
      ctx.lineCap = "round"; ctx.lineWidth = 2 * s;
      ctx.globalAlpha = a;
      for (i = 0; i < 3; i++) {
        an = hash(seed * 1.7 + i) * TAU; l = (6 + hash(seed + i * 2.3) * 10) * s;
        ctx.strokeStyle = i % 2 ? "#ffffff" : "#ffe9a8";
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // The warning badge: a lightning bolt in a dark disc, the time left as an arc.
    function boltBadge(x, y, left) {
      var pu = 1 + 0.08 * Math.sin(runT * 16);
      halo(x, y, 52 * pu, ELEC);
      ctx.fillStyle = "#0b0f22";
      ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.fill();
      ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.strokeStyle = rgba(ELEC, 0.25);
      ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.stroke();
      ctx.strokeStyle = ELEC;
      ctx.beginPath(); ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 19); ctx.lineTo(x - 10, y + 3); ctx.lineTo(x - 1, y + 3);
      ctx.lineTo(x - 5, y + 19); ctx.lineTo(x + 10, y - 3); ctx.lineTo(x + 1, y - 3);
      ctx.closePath(); ctx.fill();
    }

    function render() {
      var i;
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, view.w, view.h);
      drawSparks();
      // The ropes, the pickups and the arrow are the elements of the round's
      // entrance (Enter): the ground and its sparks are there from frame one.
      // the ridden rope last, so it always reads on top of the crossings
      for (i = 0; i < 3; i++) {
        if (i !== lane && Enter.begin(pathX(i, camP), view.h * 0.5)) {
          drawPath(paths[i], false);
          Enter.end();
        }
      }
      if (Enter.begin(pathX(lane, camP), view.h * 0.5)) {
        drawPath(paths[lane], true);
        Enter.end();
      }
      if (elec) drawElec();
      drawItems();
      if (Enter.begin(arrowX, arrowY)) {
        drawTrail();
        drawArrow();
        Enter.end();
      }
    }

    function onResize() { metrics(); }

    /* --- THE LEVEL LAYER (web target) ------------------------------------
       `levelProgress` is what a level's objective is measured against while
       the round runs, and it is the same number the result reports as
       `levelScore`: the METRES, never the score, so pickups cannot pay for a
       distance. `levelWon` is the three-star finish — the web shell has
       already played the slow motion, and the round ends through the game's
       own result so the end screen keeps these stat rows. Both are ignored by
       the playable, which has no levels — see docs/LEVELS.md. */
    function levelProgress() { return Math.floor(dist); }

    /* `applyLevel(d)` is called after the manifest's knobs are lerped and
       BEFORE reset(): it picks the biome off the LEVEL NUMBER (the two roads
       out of a fork are the same world), the rules that come with it and how
       often they come — from `rule.rate[0]` on the stretch's first level to
       `rate[1]` on its last. `null` is a free round — NEON, no rule, the game
       as it always was — or the endless run, which deals every rule of every
       biome (Fusion's mix rate), every figure and every pickup, and only dresses
       itself as a biome drawn at random, then the next every `endless.biomeM`
       metres (setBiome). The playable never calls it. */
    function applyLevel(d) {
      var n = CONFIG.level | 0, i, j, from = CONFIG.biomeFrom, B = CONFIG.biomes;
      BIO = B[0]; RULES = []; RATE = 0; STEP = 0;
      endlessNow = d == null && isEndless();
      if (endlessNow) {
        setBiome(Rand.int(0, B.length - 1), false);
        FIG = FIGURES.slice(); allBonus = [];
        for (i = 0; i < B.length; i++) {
          FIG = FIG.concat(B[i].figures);
          for (j = 0; j < B[i].rules.length; j++) if (RULES.indexOf(B[i].rules[j]) < 0) RULES.push(B[i].rules[j]);
          for (j = 0; j < B[i].bonus.length; j++) if (allBonus.indexOf(B[i].bonus[j]) < 0) allBonus.push(B[i].bonus[j]);
        }
        RATE = CONFIG.rule.mixRate;
        return;
      }
      if (n && d != null) {
        for (i = 0; i < from.length; i++) if (n >= from[i]) BIO = B[i];
        STEP = clamp((n - from[B.indexOf(BIO)]) / 5, 0, 1);
        RULES = BIO.rules;
        // Fusion deals every older rule on top of its own live rope: they share one rate
        RATE = RULES.indexOf("elec") >= 0 ? CONFIG.rule.mixRate : RULES.length ? lerpRule(CONFIG.rule.rate) : 0;
      }
      FIG = FIGURES.concat(BIO.figures);
    }

    /* --- the guide: every rule, as pages (packages/webshell/guide.js) -----
       Every page SHOWS before it tells, and its picture is a scene of the
       round painted by the round's own renderers — drawPath, drawItems,
       drawArrow, drawElec — with the round's `ctx` lent to a canvas of its
       own for the length of the call. The scene borrows every piece of round
       state those renderers read and puts it back in `finally`, so a picture
       drawn before the first round (from the title screen's Help card) reads
       nothing unset, and one drawn over a paused round changes nothing of it.
       The scene is laid out in the design space and scaled to the picture,
       cropped to the 620 px around the three ropes, so they stand on the same
       grid as in a round. */
    var PIC_W = 520, PIC_K = PIC_W / 620;
    function rail(i) { return { k: 0, p0: -6000, p1: 6000, x: slotX(i), step: T.dot }; }
    /* `bi` is the biome, `H` the picture's height in px; `setup(o, Hd)` lays
       the scene out (items, lanes, timers) before anything is drawn, and may
       turn off the arrow (`o.arrow`) or the sky (`o.sky`). */
    function scenePic(bi, H, setup) {
      var cv = document.createElement("canvas"), k = view.dpr || 1, keep = ctx, Hd = H / PIC_K,
          o = { arrow: true, sky: true, t: 0.4 }, i, g, q, mine,
          S = [BIO, paths, items, trail, camP, runT, anchorY, pMin, pMax, lane, prevLane, switchT, switchDir,
               arrowX, arrowY, arrowAng, jumpP, falling, fallT, magnetT, ghostT, shield, invT, mult,
               dotDim, dotHot, dotKey, sparks, glowGrad, beamGrad, sway, elec, flashT, bolt, deco];
      cv.width = Math.round(PIC_W * k); cv.height = Math.round(H * k);
      cv.style.width = PIC_W + "px"; cv.style.height = H + "px";
      ctx = cv.getContext("2d"); ctx.scale(k * PIC_K, k * PIC_K); ctx.translate(310 - Layout.cx, 0);
      try {
        BIO = CONFIG.biomes[bi]; sway = 0;
        dotDim = []; dotHot = []; dotKey = ""; buildDots(); mine = [dotDim, dotHot];
        camP = 0; runT = 0; anchorY = Hd - 76; pMin = anchorY - Hd - 240; pMax = anchorY + 240;
        lane = 1; prevLane = 1; switchT = 1; switchDir = 0; jumpP = -1e9; falling = false; fallT = 0;
        magnetT = 0; ghostT = 0; shield = false; invT = 0; mult = 1;
        elec = null; flashT = 0; bolt = null; deco = []; items = []; trail = [];
        paths = [];
        for (i = 0; i < 3; i++) paths.push({ idx: i, color: BIO.ropes[i], segs: [rail(i)] });
        if (setup) setup(o, Hd);
        // the arrow's place first: the magnet's pull is read off it
        for (q = -200; q <= -40; q += 12) { pathPoint(paths[prevLane], q, pa); trail.push({ x: pa.x, y: pa.y }); }
        updateArrow();

        // the ground: the biome's own gradient, centred on this frame
        g = ctx.createRadialGradient(360, Hd * 0.3, 30, 360, Hd * 0.42, Hd * 1.1);
        g.addColorStop(0, BIO.ground[0]); g.addColorStop(0.55, BIO.ground[1]); g.addColorStop(1, BIO.ground[2]);
        ctx.fillStyle = g; ctx.fillRect(0, 0, 720, Hd);
        if (o.sky) {
          // the biome's sky, its field folded into this frame's height
          buildSparks();
          for (i = 0; i < sparks.length; i++) sparks[i].y = sparks[i].y * (Hd + 80) / (view.h + 80);
          glowGrad = null;
          if (BIO.glow) {
            glowGrad = ctx.createRadialGradient(360, Hd * 1.08, 20, 360, Hd * 1.08, Hd * 0.9);
            glowGrad.addColorStop(0, rgba(BIO.glow[0], BIO.glow[1]));
            glowGrad.addColorStop(1, rgba(BIO.glow[0], 0));
          }
          beamGrad = ctx.createLinearGradient(-90, 0, 90, 0);
          beamGrad.addColorStop(0, rgba(BIO.tint, 0));
          beamGrad.addColorStop(0.5, rgba(BIO.tint, 0.07));
          beamGrad.addColorStop(1, rgba(BIO.tint, 0));
          drawSparks();
        }
        runT = o.t;
        for (i = 0; i < 3; i++) if (i !== lane) drawPath(paths[i], false);
        drawPath(paths[lane], true);
        if (elec) drawElec();
        drawItems(true);
        if (o.arrow) { drawTrail(); drawArrow(); }   // its trail down the rope it came from
      } finally {
        if (mine) for (i = 0; i < 3; i++) { freeCanvas(mine[0][i]); freeCanvas(mine[1][i]); }
        BIO = S[0]; paths = S[1]; items = S[2]; trail = S[3]; camP = S[4]; runT = S[5]; anchorY = S[6];
        pMin = S[7]; pMax = S[8]; lane = S[9]; prevLane = S[10]; switchT = S[11]; switchDir = S[12];
        arrowX = S[13]; arrowY = S[14]; arrowAng = S[15]; jumpP = S[16]; falling = S[17]; fallT = S[18];
        magnetT = S[19]; ghostT = S[20]; shield = S[21]; invT = S[22]; mult = S[23];
        dotDim = S[24]; dotHot = S[25]; dotKey = S[26]; sparks = S[27]; glowGrad = S[28]; beamGrad = S[29];
        sway = S[30]; elec = S[31]; flashT = S[32]; bolt = S[33]; deco = S[34];
        ctx = keep;
      }
      return cv;
    }
    // what a scene puts on a rope
    function put(type, path, p, more) {
      var it = { type: type, path: path, p: p, seed: 0.6 }, k;
      for (k in more || {}) it[k] = more[k];
      items.push(it);
    }
    function gemRun(path, p0, n, gap) { for (var i = 0; i < n; i++) put("gem", path, p0 + i * gap); }
    function fill(s, v) { return s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }
    // every string a page carries is already in the player's language
    function page(id, title, lv, text, pic, rows) {
      return { id: id, title: title, lv: lv, text: text, pic: pic, rows: rows };
    }
    var guide = {
      chapters: function () {
        var F = CONFIG.biomeFrom, E = CONFIG.rule.elec;
        return [
          { key: "basics", label: Lang.t("The basics"), pages: [
            page("ropes", Lang.t("Three ropes"), 0, Lang.t("Swipe left or right to change lanes. You can also tap on either side of the arrow to move it from one rope to the other."), function () {
              return scenePic(0, 240, function (o) {
                prevLane = 1; lane = 2; switchT = 0.55; switchDir = 1;
                gemRun(2, 120, 3, 80);
              });
            }),
            page("jump", Lang.t("The jump"), 0, Lang.t("Swipe up to jump. You can still change rope in the air.\n\nHoles and lasers pass under you. Mines are too tall to jump over."), function () {
              return scenePic(0, 280, function () {
                jumpP = -T.jumpLen * 0.45;
                put("gem", 1, 150, { air: true }); put("gem", 1, 240, { air: true });
              });
            }),
            page("goal", Lang.t("The run"), 0, Lang.t("Each level asks for a distance. Gems raise the score, never the progress."), function () { return scenePic(0, 200, null); }),
            page("score", Lang.t("Scoring"), 0, Lang.t("Every gem grows your combo. Watch out though: a crash or a fall breaks it."), function () {
              return scenePic(0, 200, function () { gemRun(1, 40, 2, 70); put("star", 2, 100); });
            },
            [[Lang.t("A mega gem"), "120", "#ffd43b"], [Lang.t("A combo of 6, 12…"), "+50, +100…"]]),
            page("hazards", Lang.t("Mines and traps"), 0, Lang.t("A trap costs no life, but drains points and breaks the Combo."), function () {
              return scenePic(0, 240, function () { put("mine", 0, 150); put("void", 2, 150); gemRun(1, 80, 2, 70); });
            },
            [[Lang.t("A mine"), Lang.t("−1 life"), "#ff2d55"], [Lang.t("A trap"), "−70", "#c07bff"]]),
            page("pair", Lang.t("Mine pairs"), 0, Lang.t("When two mines block two ropes, the third one is always open."), function () {
              return scenePic(0, 280, function () { put("mine", 0, 180); put("mine", 2, 180); });
            }, [[Lang.t("Through the open rope"), "+60"]]),
            page("loops", Lang.t("Loops and figures"), 0, Lang.t("Ride a figure like a loop to the end to earn a point reward."), function () {
              return scenePic(0, 240, function () {
                var r = 70, sp = r * 2.3, x = slotX(1), p0 = 40;
                paths[1].segs = [{ k: 0, p0: -6000, p1: p0, x: x, step: T.dot },
                                 { k: 3, p0: p0, p1: p0 + sp, x: x, r: r, dir: 1, step: dotStep(3, r, sp / TAU), n: 2 },
                                 { k: 3, p0: p0 + sp, p1: p0 + sp * 2, x: x, r: r, dir: -1, step: dotStep(3, r, sp / TAU), n: 2 },
                                 { k: 0, p0: p0 + sp * 2, p1: 6000, x: x, step: T.dot }];
              });
            })
          ] },
          { key: "pickups", label: Lang.t("Pickups"), pages: [
            page("x2", Lang.t("Score x2"), 0, Lang.t("Every gem, combo, loop and mine pair pays double."), function () {
              return scenePic(0, 260, function () { put("x2", 1, 180); gemRun(2, 140, 2, 80); });
            }),
            page("shield", Lang.t("Shield"), 0, Lang.t("The shield takes one crash for you. You lose no life and keep your combo.\n\nThe shield won't stop you falling into a hole."), function () {
              return scenePic(0, 260, function () { shield = true; put("shield", 1, 180); });
            }),
            page("magnet", Lang.t("Magnet"), 0, Lang.t("The magnet pulls in the gems of all three ropes, but not the ones in the air."), function () {
              return scenePic(0, 280, function () {
                magnetT = 3; put("magnet", 1, 230);
                put("gem", 0, 90); put("gem", 0, 180); put("gem", 2, 120); put("gem", 2, 210);
              });
            }),
            page("ghost", Lang.t("Ghost"), F[1], Lang.t("Mines, traps, lasers, comets and live ropes pass through you.\n\nYou still fall into holes."), function () {
              return scenePic(1, 260, function () { ghostT = 3; put("mine", 1, 6); put("ghost", 1, 180); });
            }),
            page("slow", Lang.t("Slow down"), F[2], Lang.t("You drop back to the level's starting speed, then speed up again."), function () {
              return scenePic(2, 260, function () { put("slow", 1, 180); });
            })
          ] },
          { key: "neon", label: Lang.t("Neon"), pages: [
            page("pad", Lang.t("Springboards"), F[0], Lang.t("A springboard throws you onto the next rope, the way its chevrons point.\n\nThe bounce counts as a jump, so holes and lasers pass under you."), function () {
              return scenePic(0, 300, function () { put("pad", 1, 190, { dir: 1 }); });
            })
          ] },
          { key: "prism", label: Lang.t("Prism"), pages: [
            page("laser", Lang.t("Lasers"), F[1], Lang.t("A laser crosses all three ropes, so changing rope won't help.\n\nSwipe up to jump the laser."), function () {
              return scenePic(1, 280, function () {
                put("laser", -1, 210);
                put("gem", 1, 130, { air: true }); put("gem", 1, 250, { air: true });
              });
            }),
            page("blink", Lang.t("Blinking mines"), F[1], Lang.t("A blinking mine sleeps and wakes to a rhythm. Its circular arc is visible.\n\nDodge a blinking mine, or ride through it while it sleeps."), function () {
              return scenePic(1, 260, function () {
                put("blink", 0, 200, { period: 1.5, ph: 0 });
                put("blink", 2, 200, { period: 1.5, ph: 0.5 });
              });
            })
          ] },
          { key: "storm", label: Lang.t("Storm"), pages: [
            page("break", Lang.t("Holes"), F[2], Lang.t("Jump over a hole, or switch to another rope.\n\nNeither the shield nor the ghost will stop you falling."), function () {
              return scenePic(2, 300, function () {
                jumpP = -90;
                put("break", 1, 60, { len: 150 });
                put("gem", 1, 85, { air: true }); put("gem", 1, 135, { air: true }); put("gem", 1, 185, { air: true });
              });
            })
          ] },
          { key: "comets", label: Lang.t("Comets"), pages: [
            page("comet", Lang.t("Comets"), F[3], Lang.t("A comet slides down a rope at high speed.\n\nLeave the comet's rope before it reaches you."), function () {
              return scenePic(3, 280, function () { put("comet", 1, 150); });
            }),
            page("pendulum", Lang.t("Pendulums"), F[3], Lang.t("A pendulum's mine swings between two ropes, and the third one always stays clear."), function () {
              return scenePic(3, 260, function () {
                lane = prevLane = 2;
                put("pendulum", 0, 200, { b: 1, w: TAU / 1.75, ph: -0.2 });
              });
            })
          ] },
          { key: "fusion", label: Lang.t("Fusion"), pages: [
            page("elec", Lang.t("Live ropes"), F[4],
              fill(Lang.t("Sparks always run along a rope before the electricity strikes.\n\nThen the rope goes live for a few seconds."), { w: E.warn, l: E.live }), function () {
              return scenePic(4, 280, function () {
                elec = { rope: 2, start: -600, p0: 60, p1: 900, live: false, liveT: 0, hit: false };
              });
            })
          ] }
        ];
      }
    };

    /* THE FIRST HOLE, on the very first launch only. Holes belong to a later
       biome, so level 1 deals none, and the coach's second step (the jump)
       would wait for nothing. While that step is the coach's, one hole is
       dug on the arrow's own rope a little ahead: on a straight, clear of
       every crossing and of anything already standing on that rope. A player
       who changes rope before it gets another one, three at most: past that
       the lesson is over, since the ropes stay harmless for as long as it
       lasts (spawnItems). */
    var coachHoles = 0;
    function coachHole() {
      var i, it, p, len = 160, clear;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (it.coach && it.path === lane && it.p > camP) return;
      }
      if (coachHoles >= 3) { Coach.stop(); return; }
      for (p = camP + 560; p < camP + 1800; p += 40) {
        buildAll(p + len + T.hazardClear + 100);
        if (elecBlocks(p) || !straight(lane, p - 80, p + len + 80) || !freeRange(lane, p - 60, p + len + 60)) continue;
        clear = true;
        for (i = 0; i < items.length && clear; i++) {
          it = items[i];
          if ((it.path === lane || it.path === -1) && it.p + (it.len || 0) > p - 240 && it.p < p + len + 240) clear = false;
        }
        if (!clear) continue;
        items.push({ p: p, path: lane, len: len, type: "break", seed: 0, hit: false, coach: true });
        coachHoles++;
        return;
      }
    }

    /* THE FIRST SWIPES, coached on the very first launch (the web shell's
       Coach). The arrow starts on the middle rope, so the first swipe is a
       flick sideways, toward the side rope carrying the nearest gem ahead
       (the right one while none is dealt yet), the world held until the press
       — but only after three seconds of it running (`wait`), so the player has
       seen the arrow fly on by itself.
       The second is the flick UP, the jump, and it waits for the first hole
       on the arrow's own rope to come within a jump's reach (a hole is the one
       thing only a jump clears; coachHole digs it), then holds the world
       there. */
    function coach() {
      function sideLane() {
        var i, it, bp = 1e9, bl = 2;
        for (i = 0; i < items.length; i++) {
          it = items[i];
          if ((it.type === "gem" || it.type === "star") && !it.air &&
              (it.path === 0 || it.path === 2) && it.p > camP && it.p < bp) { bp = it.p; bl = it.path; }
        }
        return bl;
      }
      function holeAhead() {
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (it.type === "break" && it.path === lane && it.p > camP && it.p - camP <= 150) return true;
        }
        return false;
      }
      return [{
        gesture: "swipe",
        wait: 3,
        at: function () { return { x: arrowX, y: arrowY - 120 }; },
        to: function () { return { x: pathX(sideLane(), camP), y: arrowY - 120 }; },
        done: function () { return lane !== 1; },
        freeze: true
      }, {
        gesture: "swipe",
        when: holeAhead,
        at: function () { return { x: arrowX, y: arrowY - 20 }; },
        to: function () { return { x: arrowX, y: arrowY - 300 }; },
        /* in the air over the hole, or about to be: any other jump (a
           springboard, a hop read as a flick) is not the one asked for */
        done: function () {
          if (!airborne()) return false;
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.type === "break" && it.path === lane && it.p + it.len > camP && it.p - camP < T.jumpLen) return true;
          }
          return false;
        },
        freeze: true
      }];
    }

    return { reset: reset, update: update, render: render,
             onDown: onDown, onMove: onMove, onUp: onUp, onResize: onResize,
             levelProgress: levelProgress, levelWon: die, applyLevel: applyLevel, guide: guide,
             coach: coach };
  })();

