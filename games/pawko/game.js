  /* ===================================================================
     1. CONFIG
     =================================================================== */
  var CONFIG = {
    title:   "Pawko",
    /* One sentence: a wave is launched by dragging a card onto the board.
       The stage under it acts that gesture — the finger carries a card to the
       top of the board, lets go, a ball rattles down the pegs. */
    tagline: "<b class=\"w-drag\">Drag</b> a <b class=\"w-card\">card</b> onto the board to drop a <b class=\"w-wave\">wave of balls</b>",
    /* NO CLOCK. A round is five waves: it ends when the last ball of the fifth
       has found a gate, however long that takes. */
    gameSeconds: 0,
    storeUrl: {
      ios:     "https://newrare.app/#playables",
      android: "https://newrare.app/#playables",
      fallback:"https://newrare.app/#playables"
    },
    designWidth: 720, designHeight: 1280, bg: "#2a0a14",
    layout: { hudHeight: 150, ctaHeight: 112, sideMargin: 30 },
    intro: { logo: null, demo: "drag", caption: "" },
    keyboard: true,
    hud: { score: true, timer: false },
    /* THE BED. One track, six windows of it: five for the bands of the climb
       (below) and a quiet, slower one under the menus. The entry points are
       the track's own seams, measured (docs/MUSIC.md): the body starts at
       10 s, breaks at 45-55, 95-110 and 130-135, and the music ends at 176. */
    /* `seam`: every window loops on the bar, two beats of crossfade ending on
       its downbeat (docs/MUSIC.md, The seam); `cut`: the playable's window,
       one seam of pre-roll into its embedded cut. */
    music: {
      volume: 0.11, fade: 1.8, seam: 1,
      cut: { from: 1, length: 34 },
      menu: { from: 0, length: 36, rate: 0.85, gain: 0.5 }
    },
    /* THE FIVE BANDS OF THE CLIMB, six levels apiece — the same stretches the
       level map names on its card. Each carries the PICTURE the round and the
       end screen are played over and the STRETCH of the track under it, so the
       two can only turn over together. `scene` is a key of CONFIG.art, injected
       out of assets/image/embed/pawko-background-phone-NN.webp. A playable is
       one round at level 0: it rides the first band, the only scene and the
       only window the builder embeds in it. */
    bands: [
      { scene: "backgroundPhone01", music: { from: 10,  length: 34 } },  //  1-6   Warm-up
      { scene: "backgroundPhone02", music: { from: 55,  length: 36 } },  //  7-12  Pressure
      { scene: "backgroundPhone03", music: { from: 105, length: 25.988 } },  // 13-18  Squeeze
      { scene: "backgroundPhone04", music: { from: 135, length: 19.988 } },  // 19-24  Overdrive
      { scene: "backgroundPhone05", music: { from: 155, length: 16 } }   // 25-30  Meltdown
    ],
    copy: {
      start:      "Tap to play",
      ctaBar:     "Install now",
      ctaEnd:     "Play the full game",
      replay:     "Replay the demo",
      scoreLabel: "Score",
      timeLabel:  "Time",
      endScore:   "Final score",
      gameOver:   "Game over",
      timeUp:     "Time's up!",
      jackpot:    "Jackpot!",
      waveLabel:  "Wave",
      multLabel:  "Mult"
    },

    /* --- game tunables ------------------------------------------------
       The level layer lerps the ones its manifest names (web.levels.tune)
       between level 1 and level 30, in place. */
    play: {
      waves: 5,          // waves of balls in a round; one card is played before each
      balls: 10,         // balls in a wave
      malusGates: 0,     // how many of the two edge gates take points away (0-2)
      pegValue: 10,      // what a classic peg pays; every other peg is a multiple of it
      gate: { edge: 50, mid: 150, jackpot: 500, malus: -100 },
      goal: 16000,       // the playable's own objective: 1 star at it, 2 at 1.5x, 3 at 2.2x
      cornerClear: 96,   // the hand stops this far above the frame's foot, so the web
                         // target's two corner pills never cover a card
      ballHits: 60       // a ball that has bounced this often burns out (a loop never ends)
    },
    physics: {
      gravity: 1300,     // design px / s^2
      peg: 0.45,         // restitution off a classic peg
      bumper: 1.05,      // ...off a bumper, which also throws the ball back at bumperKick
      bumperKick: 760,   // minimum exit speed off a bumper
      wall: 0.65,
      maxSpeed: 1600,
      step: 1 / 240      // fixed physics step; the frame is cut into as many as it needs
    }
  };

  /* ===================================================================
     2. ASSETS
     =================================================================== */
  var ASSETS = {
    /* No `logo`: this game ships a painted logotype
       (assets/image/master/pawko-title.png) and the shell hides #app-icon as
       soon as one exists. The balls, the card pictograms and the decor pool
       are painted too — cut out of pawko-object-other.png and named in
       art.objects of the manifest (ball01-05, icon01-08, decor-01..04). */
    images: {},
    sounds: {
      // The background bed, looped and crossfaded by Music. The playable's cut
      // is the FIRST band's window and nothing else; the web target ships the
      // whole track instead (`web.music` in the manifest):
      //   ffmpeg -ss 9 -t 35 -i assets/audio/music/pawko.mp3 -ac 1 -ar 44100 -b:a 64k music.mp3
      music: "data:audio/mpeg;base64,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BAUHR8bNmUAHx7baOqKHC8GbBBE06ZWrWTyVGA0IjhLXtPQtLtWTmyqfP15YMLVr0z+dPzKy9mTM7jrlrbOdXfmemh45Tqcf3f2tct8zaZ2mQb89RZT3FjhLXhceCuWEv+CBmByhy5YiCp2EjwCABRItompLXFiQ5RPtQnz62YL17quzGFATUKJUmAgIgaPCV2HSobEoaUDSj2eUHYKrDX4ig1Knf5Y8W/+Iv8Sw1/7/+1LEvYAKSHNbrTEmgTyPrHawsARU6hVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsTKgBLFI1u5lgABFIlj154wAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"
      // No sfx clip here: every key the game plays is a role of the house kit,
      // mapped by `sfx` in manifest.json and injected by the builder.
    }
  };

  /* ===================================================================
     6. GAME — PAWKO
     A pachinko board of pegs under a chute. A round is FIVE WAVES of balls,
     and before each one the player plays ONE card of the five in their hand,
     by dragging it onto the board: where it is let go is where the wave falls
     from. The board opens plain brass — every special on it is one a card put
     there.

     THE SCORE IS POINTS x MULT. Every peg a ball touches pays its points, and
     every point is multiplied by the MULT in force at that instant (the right
     pill of the HUD). The Mult is what a good hand builds: some cards add to
     it for one wave, some for the rest of the round, a few multiply it. A
     strong combination is meant to break the game — the cap (MULT_CAP) is
     there for the HUD's digits, not for the balance.

     FOUR KINDS OF CARD, and the difference is the whole strategy:
       peg    turns classic pegs into a special for the rest of the round
       wave   lasts the ONE wave it is played before
       charm  a passive that stays for the rest of the round, often growing
       meta   plays with the cards themselves (copy, bring back)
     A card played leaves the hand and the slot is dealt a new one before the
     next wave, out of the level's pile: the hand is a choice, and a card kept
     for later is a plan.
     =================================================================== */
  var Game = (function () {
    var P = CONFIG.play, PH = CONFIG.physics;

    /* --- geometry (design px), rebuilt by geometry() ------------------- */
    var BL, BR, BW;                 // the board's left / right edge and width
    var BOARD_TOP;                  // the pinboard begins under the HUD (balls spawn just under it)
    var GATE_TOP, GATE_BOTTOM, GATE_H = 56;
    var CHARM_Y, CHARM_BAND = 46;   // the charm strip, between the gates and the hand
    var DECK_Y;                     // the hand, at the foot of the frame: under the thumb
    var ROW0_Y, ROWS, PITCH_X = 66, PITCH_Y = 60;
    var BOARD_N;                    // the pegs a card may turn: every row but the top one
    var PEG_R = 11, BUMPER_R = 13, BALL_R = 12;
    var CARD_W = 118, CARD_H = 128, CARD_GAP = 12;
    var CAST_S = 0.7;               // a card dropped: its effect plays this long before the wave leaves

    /* --- the guards: what keeps a broken combination playable -------------- */
    var MULT_CAP = 999;             // the HUD writes the score in 78 px digits
    var MAX_BALLS = 80;             // ball-on-ball is n^2 a physics step
    var MAX_DEPTH = 4;              // an arc or a domino chain stops this many links deep
    /* A BALL NEVER STAYS STUCK. A ball that has not left a small circle for
       JAM_S seconds is jammed — wedged between a wall and a peg, or resting
       in a pocket — and the peg it leans on is BUSTED: gone for the game, in
       an explosion that pays JAM_PAY classic pegs. A ball can never grow
       past MAX_BALL_R, the widest that still fits between two pegs of a row.
       And a wave that drags past WAVE_MAX_S burns its last balls out, so no
       pocket the board can build ever holds a round hostage. */
    var JAM_R = 9, JAM_S = 1.1, JAM_PAY = 50, MAX_BALL_R = 19, WAVE_MAX_S = 45;
    var CHAIN_BUDGET = 300;         // chained triggers a wave may queue
    var MILESTONES = [5, 10, 25, 50, 100, 250, 500, 999];

    /* --- the peg types --------------------------------------------------
       `mul` is what a hit pays, in classic pegs (CONFIG.play.pegValue): the
       level layer raises the peg value along the climb, so every number on
       the board — and the objective with it — grows with the level. */
    var TYPES = {
      classic:   { mul: 1,  color: "#ffcf5a" },
      bumper:    { mul: 3,  color: "#ff4d6d", r: BUMPER_R },
      fire:      { mul: 2,  color: "#ff7a1a" },
      ice:       { mul: 2,  color: "#5ad8ff" },
      magnet:    { mul: 2,  color: "#c46bff" },
      bomb:      { mul: 25, color: "#3a3a4a" },
      prism:     { mul: 2,  color: "#ff9ff3" },
      lightning: { mul: 2,  color: "#8fe3ff" },
      lucky:     { mul: 1,  color: "#5be37a" },
      glass:     { mul: 5,  color: "#d6f6ff" },
      echo:      { mul: 1,  color: "#9d7bff" },
      mirror:    { mul: 1,  color: "#d8dce8" },
      golden:    { mul: 1,  color: "#ffd700" },
      portal:    { mul: 2,  color: "#6a5cff", r: 14 },
      spike:     { mul: 50, color: "#ff3355" },
      /* THE JINX PEGS. No card makes one: a jinx puts them on the board
         between two waves (JINX, below). They pay nothing, no charm counts
         them and no mirror copies them. */
      rust:      { mul: 0,  color: "#b06a3c", bad: true },
      trap:      { mul: 0,  color: "#e0406a", bad: true },
      leech:     { mul: 0,  color: "#9b4dff", bad: true },
      vortex:    { mul: 0,  color: "#3fd0c0", bad: true, r: 14 },
      tar:       { mul: 0,  color: "#8a8496", bad: true },
      mine:      { mul: 0,  color: "#ff3b30", bad: true },
      drain:     { mul: 0,  color: "#7f8cff", bad: true }
    };
    /* the three heats a ball can carry: how long, and what they add to a hit
       (in classic pegs — a burning ball pays half a peg more, a frozen one a
       whole peg more, a charged one pays double) */
    var BURN_S = 3, FROZEN_S = 2, CHARGED_S = 3, BURN_ADD = 0.5, FROZEN_ADD = 1;
    var MAGNET_REACH = 110, MAGNET_PULL = 320;   // a magnet peg pulls balls this far, this hard
    var BLAST_REACH = 130, BLAST_SPEED = 900;    // a bomb throws every ball inside its reach
    var ALWAYS = 1e9;                            // a heat that lasts the whole wave
    var VORTEX_REACH = 120, VORTEX_PULL = 520;   // a vortex pulls harder than a magnet
    var BAR_R = 5;                               // half the thickness of a barrier's bar
    var WIND_ACC = 240;                          // design px / s^2, sideways

    /* --- the jinxes -------------------------------------------------------
       WHAT MAKES A LEVEL HARDER THAN ITS OBJECTIVE. From level 2 on, a jinx
       strikes the board between two waves: before the card of the next wave
       is chosen, so the card can answer it. EVERY LEVEL BRINGS ITS OWN — the
       jinx whose "lv" it is always strikes first on that level — and the
       others are drawn from the ones the climb has already shown (buildPlan,
       seeded by the level like the pile).
       "span" is how long it lasts: "game" (it stays on the board), "wave"
       (the wave that follows), "turn" (the card being chosen) or "now" (it
       has happened). The name and the one sentence are what the player
       reads: on the notice as it strikes, and on its guide page. */
    var JINX = {
      rust:       { lv: 2,  span: "game", color: "#b06a3c", name: "Rust",         text: "Rusty pegs pay nothing." },
      short:      { lv: 3,  span: "wave", color: "#ff8a5c", name: "Short wave",   text: "This wave has 3 fewer balls." },
      barrier:    { lv: 4,  span: "game", color: "#d8c6a8", name: "Barrier",      text: "A barrier stands on the board and balls roll along it." },
      trap:       { lv: 5,  span: "game", color: "#e0406a", name: "Trap",         text: "A trap peg swallows one ball a wave." },
      lid:        { lv: 6,  span: "wave", color: "#9aa0b4", name: "Lid",          text: "The jackpot pays nothing this wave." },
      wind:       { lv: 7,  span: "wave", color: "#8fd8ff", name: "Wind",         text: "The wind pushes the balls to one side this wave." },
      leech:      { lv: 8,  span: "game", color: "#9b4dff", name: "Leech",        text: "A leech peg takes points away on every hit." },
      vortex:     { lv: 9,  span: "game", color: "#3fd0c0", name: "Vortex",       text: "A vortex pulls balls in and drops them straight into the exit below." },
      tax:        { lv: 10, span: "wave", color: "#ffb830", name: "Tax",          text: "The global multiplier is halved this wave." },
      tar:        { lv: 11, span: "game", color: "#8a8496", name: "Tar",          text: "A tar peg stops the ball and puts out its fire, ice and charge." },
      penalty:    { lv: 12, span: "wave", color: "#c46bff", name: "Bad exit",     text: "One more exit takes points away this wave." },
      fuse:       { lv: 13, span: "wave", color: "#ff7a1a", name: "Short fuse",   text: "Balls burn out after 14 hits this wave." },
      mine:       { lv: 14, span: "game", color: "#ff3b30", name: "Mine",         text: "A mine blows up once a wave and destroys every ball near it." },
      blackout:   { lv: 15, span: "wave", color: "#7a80a0", name: "Blackout",     text: "Some special pegs go out this wave and act as classic pegs." },
      blind:      { lv: 16, span: "turn", color: "#6a6480", name: "Blindfold",    text: "Your cards are face down for this turn." },
      curse:      { lv: 17, span: "wave", color: "#a06bd8", name: "Cursed balls", text: "3 balls of this wave are cursed and their hits take points away." },
      lock:       { lv: 18, span: "turn", color: "#aab0c4", name: "Padlock",      text: "One card of your hand is locked for this turn." },
      sinkhole:   { lv: 19, span: "game", color: "#8a6a55", name: "Sinkhole",     text: "A patch of pegs falls away for the rest of the game." },
      drain:      { lv: 20, span: "game", color: "#7f8cff", name: "Drain",        text: "A drain peg takes 0.2 off the global multiplier on every hit, until the end of the wave." },
      tarnish:    { lv: 21, span: "now",  color: "#c9a25a", name: "Tarnish",      text: "Some of your special pegs turn back into classic pegs." },
      roof:       { lv: 22, span: "game", color: "#d8c6a8", name: "Roof",         text: "A roof stands over the jackpot." },
      pickpocket: { lv: 23, span: "now",  color: "#ff5c8a", name: "Pickpocket",   text: "A thief takes 8% of your score." },
      razor:      { lv: 24, span: "wave", color: "#ff3355", name: "Razor walls",  text: "A ball that touches a side wall is destroyed this wave." },
      phantom:    { lv: 25, span: "wave", color: "#b9c0d8", name: "Phantom pegs", text: "Some classic pegs fade out this wave and balls pass through them." },
      ceiling:    { lv: 26, span: "wave", color: "#ffd166", name: "Ceiling",      text: "The global multiplier can't go above x5 this wave." },
      hush:       { lv: 27, span: "wave", color: "#a890d8", name: "Hush",         text: "Your charms sleep through this wave." },
      burn:       { lv: 28, span: "now",  color: "#ff5a1a", name: "Burnt card",   text: "One card of your hand goes up in smoke." },
      plague:     { lv: 29, span: "now",  color: "#7bd04a", name: "Plague",       text: "Every jinxed peg spreads to a neighbour." },
      house:      { lv: 30, span: "wave", color: "#e04040", name: "House edge",   text: "Exits pay half this wave and penalty exits take double." }
    };
    var JINX_KEYS = [];
    for (var jk in JINX) if (JINX.hasOwnProperty(jk)) JINX_KEYS.push(jk);
    /* how many pegs a peg jinx turns: a share of the board, or a count */
    var JINX_PEGS = { rust: { pct: 12 }, trap: { n: 4 }, leech: { pct: 5 }, vortex: { n: 2 },
                      tar: { pct: 6 }, mine: { n: 3 }, drain: { pct: 5 } };
    /* the waves a level's jinxes strike BEFORE, by how many it has */
    var JINX_WAVES = [[], [3], [2, 4], [2, 3, 4], [2, 3, 4, 5]];
    var LEECH_PAY = 5, FUSE_HITS = 14, CEILING = 5, THEFT = 0.08, CURSED = 3, SHORT_BALLS = 3;

    /* --- the cards ------------------------------------------------------
       `icon` is a painted cut of the object sheet (CONFIG.art.iconNN, adopted
       in the manifest). `lv` is the level a card joins the pile at — the
       first band teaches the eight basics, and the rest arrive four at a time
       so a new card is met, not buried. `w` is how often the pile deals it:
       the cards that break the game are the rare ones. A peg card's `pct` is
       the share of the board it turns, written on the card as a percentage:
       a count of pegs was a handful on a board of a hundred, and a share
       reads the same whatever the board's size. The name and the description
       are what the player reads — the copy desk translates them. */
    var CARDS = {
      // --- pegs: the board is built out of these, for the rest of the round
      fire:      { kind: "peg", pct: 30, lv: 1,  w: 4, icon: "icon02", color: "#ff7a1a", name: "Fire",    desc: "30% of the pegs catch fire" },
      ice:       { kind: "peg", pct: 30, lv: 1,  w: 4, icon: "icon03", color: "#5ad8ff", name: "Ice",     desc: "30% of the pegs turn to ice" },
      bumper:    { kind: "peg", pct: 25, lv: 1,  w: 4, icon: "icon04", color: "#ff4d6d", name: "Bumper",  desc: "25% of the pegs become bumpers" },
      magnet:    { kind: "peg", pct: 15, lv: 1,  w: 4, icon: "icon05", color: "#c46bff", name: "Magnet",  desc: "15% of the pegs turn magnetic" },
      bomb:      { kind: "peg", pct: 10, lv: 1,  w: 4, icon: "icon06", color: "#9aa0b4", name: "Bomb",    desc: "10% of the pegs become bombs" },
      prism:     { kind: "peg", pct: 15, lv: 2,  w: 3, icon: "icon09", color: "#ff9ff3", name: "Prism",   desc: "15% of the pegs split a ball in two" },
      lucky:     { kind: "peg", pct: 30, lv: 3,  w: 3, icon: "icon10", color: "#5be37a", name: "Lucky",   desc: "On 30% of the pegs, one hit in four pays x10" },
      lightning: { kind: "peg", pct: 20, lv: 4,  w: 3, icon: "icon11", color: "#8fe3ff", name: "Spark",   desc: "20% of the pegs zap 3 neighbours" },
      glass:     { kind: "peg", pct: 30, lv: 5,  w: 3, icon: "icon12", color: "#d6f6ff", name: "Glass",   desc: "30% of the pegs pay x5 but break after 3 hits" },
      echo:      { kind: "peg", pct: 15, lv: 7,  w: 3, icon: "icon13", color: "#9d7bff", name: "Echo",    desc: "15% of the pegs replay the last special the ball triggered" },
      mirror:    { kind: "peg", pct: 15, lv: 7,  w: 3, icon: "icon14", color: "#d8dce8", name: "Mirror",  desc: "15% of the pegs copy the special next to them" },
      golden:    { kind: "peg", pct: 10, lv: 2,  w: 3, icon: "icon15", color: "#ffd700", name: "Midas",   desc: "10% of the pegs add +0.1 to the global multiplier on every hit", mult: true },
      portal:    { kind: "peg", pct: 6,  lv: 8,  w: 2, icon: "icon16", color: "#6a5cff", name: "Portal",  desc: "6% of the pegs send a ball back to the top" },
      spike:     { kind: "peg", pct: 5,  lv: 8,  w: 2, icon: "icon17", color: "#ff3355", name: "Spike",   desc: "5% of the pegs destroy a ball but pay x50" },
      // --- waves: one wave, the one the card is played before
      double:    { kind: "wave", lv: 1,  w: 4, icon: "icon01", color: "#ffd166", name: "Double",  desc: "Classic pegs pay double for this wave" },
      gold:      { kind: "wave", lv: 1,  w: 4, icon: "icon08", color: "#ffb830", name: "Gold",    desc: "No penalty, and exits pay double" },
      balls:     { kind: "wave", lv: 1,  w: 4, icon: "icon07", color: "#ff5c5c", name: "Balls",   desc: "6 more balls for this wave", n: 6 },
      molten:    { kind: "wave", lv: 2,  w: 3, icon: "icon18", color: "#ff5a1a", name: "Magma",   desc: "Balls burn for the whole wave" },
      fever:     { kind: "wave", lv: 2,  w: 3, icon: "icon19", color: "#ff7ab8", name: "Fever",   desc: "Each special peg hit adds +0.1 to the global multiplier", mult: true },
      twins:     { kind: "wave", lv: 3,  w: 3, icon: "icon20", color: "#6ee08a", name: "Twins",   desc: "Every ball drops with a twin" },
      combo:     { kind: "wave", lv: 3,  w: 3, icon: "icon21", color: "#7be05a", name: "Combo",   desc: "Each hit adds x0.1 to the ball's next hits" },
      chain:     { kind: "wave", lv: 4,  w: 1, icon: "icon22", color: "#ff8a3c", name: "Chain reaction", desc: "x1.5 global multiplier for every explosion this wave" },
      heavy:     { kind: "wave", lv: 4,  w: 3, icon: "icon23", color: "#a9a9b8", name: "Heavy",   desc: "Big balls: +0.5 classic peg a hit" },
      cryo:      { kind: "wave", lv: 5,  w: 3, icon: "icon24", color: "#7ac8ff", name: "Cryo",    desc: "Every ball is frozen" },
      thermal:   { kind: "wave", lv: 5,  w: 2, icon: "icon25", color: "#ff6ad5", name: "Thermal shock", desc: "Fire meeting ice explodes for 10 classic pegs" },
      lastCall:  { kind: "wave", lv: 6,  w: 1, icon: "icon26", color: "#ffcf5a", name: "Last call", desc: "x3 global multiplier, on the last wave only", mult: true,
                   endlessDesc: "x3 global multiplier for this wave" },
      bouncy:    { kind: "wave", lv: 8,  w: 3, icon: "icon27", color: "#ff6b6b", name: "Bouncy",  desc: "Livelier balls that last twice as long" },
      ghost:     { kind: "wave", lv: 9,  w: 3, icon: "icon28", color: "#b48cff", name: "Ghost",   desc: "Balls pass through classic pegs" },
      rain:      { kind: "wave", lv: 9,  w: 3, icon: "icon29", color: "#5ab0ff", name: "Rain",    desc: "Balls fall across the whole board" },
      goldBall:  { kind: "wave", lv: 10, w: 3, icon: "icon30", color: "#ffd700", name: "Gold ball", desc: "Gold balls pay x5 on hits and exits" },
      jackpotRush: { kind: "wave", lv: 10, w: 3, icon: "icon31", color: "#ff4d6d", name: "Jackpot rush", desc: "The jackpot is twice as wide" },
      overcharge:{ kind: "wave", lv: 11, w: 2, icon: "icon32", color: "#c46bff", name: "Surge",   desc: "Charged balls pay x2 per hit and they pull the other balls" },
      encore:    { kind: "wave", lv: 11, w: 1, icon: "icon33", color: "#ff4d6d", name: "Encore",  desc: "The wave drops a second time" },
      allIn:     { kind: "wave", lv: 12, w: 1, icon: "icon34", color: "#ffb830", name: "All in",  desc: "x2 global multiplier, but the edge exits become penalty exits", mult: true },
      // --- charms: for the rest of the round, and a second copy stacks
      wildfire:  { kind: "charm", lv: 6,  w: 2, icon: "icon35", color: "#ff7a1a", name: "Wildfire", desc: "After each wave, every fire peg lights a neighbour" },
      pyro:      { kind: "charm", lv: 6,  w: 2, icon: "icon36", color: "#ff5a1a", name: "Pyro",    desc: "Every fire hit adds 1 point to all fire pegs" },
      collector: { kind: "charm", lv: 6,  w: 2, icon: "icon37", color: "#ffd166", name: "Hoarder", desc: "+0.5 global multiplier for every card played", mult: true },
      clover:    { kind: "charm", lv: 3,  w: 2, icon: "icon38", color: "#5be37a", name: "Clover",  desc: "Doubles the chance of 'lucky pegs' as well as golden balls" },
      domino:    { kind: "charm", lv: 4,  w: 1, icon: "icon39", color: "#9aa0b4", name: "Domino",  desc: "A blast sets off the bombs near it, +1 global multiplier each" },
      shards:    { kind: "charm", lv: 5,  w: 2, icon: "icon40", color: "#d6f6ff", name: "Shards",  desc: "+0.5 global multiplier for the game per glass peg broken" },
      reverb:    { kind: "charm", lv: 7,  w: 1, icon: "icon41", color: "#9d7bff", name: "Reverb",  desc: "Special pegs trigger twice" },
      martyr:    { kind: "charm", lv: 8,  w: 2, icon: "icon42", color: "#ff3355", name: "Martyr",  desc: "+0.5 global multiplier for the game per ball lost" },
      unison:    { kind: "charm", lv: 9,  w: 2, icon: "icon43", color: "#ffe08a", name: "Unison",  desc: "If half the pegs share one special, those pegs pay x2" },
      rainbow:   { kind: "charm", lv: 9,  w: 2, icon: "icon44", color: "#ff9ff3", name: "Rainbow", desc: "Each kind of special on the board adds +1 to the global multiplier", mult: true },
      interest:  { kind: "charm", lv: 10, w: 2, icon: "icon45", color: "#ffcf5a", name: "Interest", desc: "Every ball in an exit adds 1% of your score" },
      jackpotHunt: { kind: "charm", lv: 10, w: 2, icon: "icon46", color: "#ff4d6d", name: "Jackpot hunt", desc: "x1.1 global multiplier for the game per jackpot ball" },
      snowball:  { kind: "charm", lv: 11, w: 2, icon: "icon47", color: "#5ad8ff", name: "Snowball", desc: "A frozen ball grows for every hit on an ice peg" },
      contagion: { kind: "charm", lv: 11, w: 1, icon: "icon48", color: "#c46bff", name: "Spread",  desc: "A charged ball charges every ball it touches" },
      // --- meta: the cards themselves
      blueprint: { kind: "meta", lv: 7,  w: 1, icon: "icon49", color: "#e8e2d0", name: "Copy",    desc: "Plays the last card again" },
      recycler:  { kind: "meta", lv: 12, w: 1, icon: "icon50", color: "#e8e2d0", name: "Recall",  desc: "The last card played comes back to your hand" }
    };
    var CARD_KEYS = [];
    for (var ck in CARDS) if (CARDS.hasOwnProperty(ck)) CARD_KEYS.push(ck);
    /* A card's sentence. Last call is the one that reads differently in the
       endless run, which has no last wave: every wave may be the last one
       there, since the first one to miss its quota ends the run, so the card
       is played on any wave and says so. */
    function descOf(key) {
      // the round's own flag, not CONFIG's: the shell only clears that one at the
      // next start, and the codex read after a run would keep the endless wording
      return endlessOn && !ended && CARDS[key].endlessDesc ? CARDS[key].endlessDesc : CARDS[key].desc;
    }

    /* WHAT A CARD IS, READ FROM ITS CORNER. The kind owns the tag in the
       top-left corner — one colour and one shape each, the same on the hand,
       the big card and the collection — and the rarity owns the rim and the
       price tag. The rarity is the pile's own weight (`w`): what is dealt
       least is worth the most. The ladder is silver, emerald, gold and a
       rainbow epic (`step` is the card's `r-<step>` class: the epic's rim
       and tag band run the rainbow, the canvas draws its pink). */
    var KINDS = {
      peg:   { name: "Peg",   plural: "Pegs",   span: "For the whole game", color: "#ff8a3c" },
      wave:  { name: "Wave",  plural: "Waves",  span: "For one wave",        color: "#5ad8ff" },
      charm: { name: "Charm", plural: "Charms", span: "Stays for the game", color: "#c46bff" },
      meta:  { name: "Trick", plural: "Tricks", span: "Plays with your cards", color: "#e8e2d0" }
    };
    var KIND_KEYS = ["peg", "wave", "charm", "meta"];
    var RARITY = {
      4: { name: "Common",   color: "#c9d0dc", step: 1 },
      3: { name: "Uncommon", color: "#46e07a", step: 2 },
      2: { name: "Rare",     color: "#ffc93c", step: 3 },
      1: { name: "Epic",     color: "#ff4fb3", step: 4 }
    };
    var RAINBOW = "linear-gradient(90deg, #ff4d6d, #ffb830, #ffe14d, #46e07a, #4fc3ff, #b76bff, #ff4d6d)";
    /* the kind's shape, as the DOM card draws it (kindGlyph is the canvas's) */
    var KIND_SVG = {
      peg:   '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="9.4" fill="none" stroke-width="2.6"/>',
      wave:  '<path d="M2 13 C5.5 4.5 9 4.5 12 13 S18.5 21.5 22 13" fill="none" stroke-width="3.2" stroke-linecap="round"/>',
      charm: '<path d="M12 1.5 L20.8 12 L12 22.5 L3.2 12 Z"/>',
      meta:  '<rect x="2.5" y="2.5" width="12.5" height="12.5" rx="2.5" fill="none" stroke-width="2.6"/><rect x="9" y="9" width="12.5" height="12.5" rx="2.5"/>'
    };

    /* --- state ------------------------------------------------------------ */
    var pegs, rows, balls, spawnQ, gates, hand, pile, pend, arcs;
    var state, stateT, wave, score, hits, gateScore, waveScore, bestWave, bestMult;
    var ended, tapX, levelD, target, goalHit, BAND;
    var boost, charm, charmOrder, lastPlayed, played, typeCount, chainLeft, encoreLeft;
    var waveAdd, waveX, roundAdd, roundX, fireBonus, milestone, boomT, goldLeft;
    var deckShake, ballId, burnt;
    var jinx, plan, struck, bars, booms, charmKeep, waveT, busted, bustT, glows;
    var endlessOn, jinxSet, jinxQ, jinxHold, missedWave;   // the endless run (isEndless, quotaFor)
    var hudDirty = false;          // the endless wave pill is owed a rewrite (addScore → update)
    /* THE OMEN: how a jinx arrives. Its emblem slams onto the middle of the
       board (OMEN_IN), which darkens under it, holds there while its orbs
       leave for what they change (OMEN_HOLD), then flies down to the strip
       and becomes its token (OMEN_FLY). */
    var omen, OMEN_IN = 0.2, OMEN_HOLD = 0.75, OMEN_FLY = 0.36, OMEN_R = 84;
    var OMEN_AGAIN = 2.5;           // a jinx struck again on an endless wave: its whole omen this much faster
    var JCHIP = 38;                 // a jinx's token on the strip: bigger than a charm's chip   // the jinxes, the blasts
    var sprites, bgCanvas, bgHasScene, acc, sfxT, sfxAt, tAnim;
    var spriteSig, bgSig;   // what the two caches were last baked for (buildSprites, buildBackground)
    var drag, ghost;   // the card under the finger, and the one melting into the chute
    var zoom = null;   // the card opened at full size, over the round
    var orbs, castFrom, castWord, chute, chipWait, chipPop, multHold, multWait;   // the cast (castFx)
    var seed;

    /* --- the level ------------------------------------------------------ */
    /* The web target's level layer hands `d` (0 at the foot of the climb, 1 at
       the top) before the round starts, and null for an endless run. The
       objective is the same number the map writes on its card — one lerp over
       web.levels.objective — so the gauge behind the pegs and the pill in the
       corner can never disagree. A playable never gets the call and plays to
       its own goal. */
    function applyLevel(d) { levelD = (d == null) ? null : d; }
    /* THE OBJECTIVE OF EACH LEVEL, written out. A level is its pile and its
       jinxes, both seeded by its number, and two levels side by side are two
       different puzzles: one deals Midas and Fever in its opening hand, the
       next a Tax and a Vortex. A straight line from level 1 to level 30
       left the first worth three times its objective, the second eight and
       the ninth barely one. So each objective is MEASURED, on a headless
       bench of this file (60 games a level, two pilots: one that picks its
       card by value, one that picks at random): the score four games in
       five reach with the weaker pilot, and never more than the better
       pilot's median over 1.5 — the first star is easy, the second (1.5x)
       is a good game and the third (2.2x) a rare one. The last band asks for
       more, since nothing is gated behind it: the mean of the two medians
       over 1.5. It is not monotonic and should not be. The map reads the same table through levelGoal,
       and "web.levels.objective" in the manifest keeps its two ends for the
       economy. Re-measure it when a card, a jinx or the tune changes. */
    var GOALS = [0,
       35500,  62000,  46500,  41500,  35500,  43000,  37500,  56000,  27000,  45000,
       29500,  35000,  34500,  31500,  46000,  66500,  90000,  62000,  75000,  56000,
       62500,  90500,  82000,  84500,  89000, 138000, 111500, 111000, 120500, 137000];
    function levelGoal(n) { return GOALS[n] ? { goal: GOALS[n] } : null; }
    /* THE ENDLESS RUN (the star above level 30; CONFIG.endlessRun) has no
       fifth wave: waves follow one another until one of them banks less than
       its QUOTA. Every wave of it is also one jinx heavier than the last
       (endlessStrikes) and deals from the whole collection.
       The quota is the points to bank DURING that wave alone, and one small
       formula: QUOTA_BASE x QUOTA_STEP^(wave - 1), rounded to QUOTA_ROUND.
       Where the numbers come from. The endless board is the climb's own
       foot (tune(null) puts the knobs back to level 1: pegValue 10, balls
       10, gates 50/150/500) and GOALS is what four games in five reach in
       FIVE waves, so a fifth of a goal is an average wave, once divided by
       what the climb adds to the board (pegs x(1+d), gates x(1+2d), roughly
       x(1+1.5d) with d = (level - 1) / 29). For levels 5 to 11 that gives
       3 800 to 8 200 a wave, around 5 800. WAVE 1 IS THE LIGHTEST WAVE OF A
       ROUND — nothing is built yet, every later wave rides on the pegs and
       charms of the ones before — so the base takes the low end of that
       range: 4 000. The step is the first guess, +12% a wave: wave 10 asks
       11 100, wave 20 34 500, wave 30 107 000. NOT MEASURED on a bench:
       retune the two numbers. */
    var QUOTA_BASE = 4000, QUOTA_STEP = 1.12, QUOTA_ROUND = 100;
    function quotaFor(n) {
      return Math.round(QUOTA_BASE * Math.pow(QUOTA_STEP, Math.max(0, n - 1)) / QUOTA_ROUND) * QUOTA_ROUND;
    }
    /* The end screen's face for the endless run (it earns no star): waves
       survived for the neutral and the happy one. */
    var ENDLESS_FACE = [5, 10];
    function isEndless() { return CONFIG.endlessRun === true; }
    function goalOf() {
      var L = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.objective;
      if (levelD != null && GOALS[CONFIG.level | 0]) return GOALS[CONFIG.level | 0];
      if (levelD == null || !L) return P.goal;
      var step = L.step || 1, v = L.from + (L.to - L.from) * levelD;
      return Math.round(v / step) * step;
    }
    function bandFor() {
      var b = CONFIG.bands;
      if (!CONFIG.level) return b[0];
      return b[clamp(Math.floor((CONFIG.level - 1) / 6), 0, b.length - 1)];
    }
    /* The highest `lv` a level deals from. A playable and a free round deal
       from the whole set — a playable sells on the combinations — and so does
       the endless run above the map. */
    function levelCap() {
      var n = CONFIG.level | 0;
      return n >= 1 && n <= 30 ? n : 99;
    }

    /* A tiny LCG for what has to be the same every time a level is opened:
       the pile dealt. The pile is the puzzle of a level, so it is seeded by
       the level number; the playable and the endless run draw from Rand. */
    function lcg() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function draw() { return CONFIG.level ? lcg() : Math.random(); }

    /* --- helpers ---------------------------------------------------------- */
    function font(size, weight) {
      return (weight || 900) + " " + Math.round(size) + "px -apple-system,Segoe UI,Roboto,sans-serif";
    }
    function roundRect(g, x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }
    function makeCanvas(w, h) {
      var c = document.createElement("canvas");
      c.width = Math.ceil(w * view.dpr); c.height = Math.ceil(h * view.dpr);
      c.getContext("2d").scale(view.dpr, view.dpr);
      return c;
    }
    function shuffle(a) {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(draw() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }
    /* A number a player reads at a glance: 12 345 stays whole, past that it
       is compacted (98.7k, 1.2M) so a broken combination fits a floating
       value. */
    function fmtNum(v) {
      var a = Math.abs(v);
      if (a < 100000) return String(Math.round(v));
      if (a < 1e6) return (v / 1000).toFixed(a < 1e5 ? 1 : 0) + "k";
      return (v / 1e6).toFixed(a < 1e7 ? 2 : 1) + "M";
    }
    function fmtMult(m) {
      if (m < 10) return "x" + (Math.round(m * 10) / 10);
      return "x" + Math.round(m);
    }

    /* --- geometry --------------------------------------------------------- */
    /* Top to bottom: the board right under the HUD, the gates at its foot,
       the charm strip, then the HAND at the foot of the frame, where a thumb
       rests — a card is picked up there and carried UP onto the board. The
       hand stops short of the frame's foot on every target: the web build's
       corner pills (the level's stars, MENU / OPTIONS) sit in the last ~70 px,
       and the playable's CTA bar is already out of Layout. */
    function geometry() {
      BL = Layout.left; BR = Layout.right; BW = BR - BL;
      BOARD_TOP = Layout.top + 8;
      DECK_Y = Math.min(Layout.bottom, view.h - P.cornerClear) - CARD_H;
      CHARM_Y = DECK_Y - CHARM_BAND / 2 - 2;
      GATE_BOTTOM = DECK_Y - CHARM_BAND;
      GATE_TOP = GATE_BOTTOM - GATE_H;
      ROW0_Y = BOARD_TOP + 56;
      ROWS = Math.max(6, Math.floor((GATE_TOP - 64 - ROW0_Y) / PITCH_Y) + 1);
    }

    /* The board: staggered rows, ten pegs on an even row, nine on an odd one,
       every peg a classic one until a card says otherwise. */
    function buildPegs() {
      pegs = []; rows = [];
      for (var r = 0; r < ROWS; r++) {
        var odd = r % 2, n = odd ? 9 : 10, x0 = BL + PITCH_X / 2 + (odd ? PITCH_X / 2 : 0);
        var row = [];
        for (var c = 0; c < n; c++) {
          var peg = { x: x0 + c * PITCH_X, y: ROW0_Y + r * PITCH_Y, type: "classic", r: PEG_R,
                      flash: 0, wait: 0, hide: false, spent: false, dead: false, cracks: 0, row: r, id: pegs.length,
                      off: false, ghost: false, k0x: 0, k0y: 0, kt: 0 };
          pegs.push(peg); row.push(peg);
        }
        rows.push(row);
      }
      BOARD_N = pegs.length - rows[0].length;
    }
    function placePegs() {   // after a resize: same pegs, new positions
      for (var r = 0; r < rows.length; r++) {
        var odd = r % 2, x0 = BL + PITCH_X / 2 + (odd ? PITCH_X / 2 : 0);
        for (var c = 0; c < rows[r].length; c++) {
          rows[r][c].x = x0 + c * PITCH_X; rows[r][c].y = ROW0_Y + r * PITCH_Y;
        }
      }
    }
    function setType(peg, type) {
      peg.type = type; peg.r = TYPES[type].r || PEG_R; peg.spent = false; peg.cracks = 0; peg.flash = 1;
    }
    function classicPegs(skipTopRow) {
      var out = [];
      for (var i = 0; i < pegs.length; i++) {
        var p = pegs[i];
        if (p.type === "classic" && !p.dead && !(skipTopRow && p.row === 0)) out.push(p);
      }
      return out;
    }
    /* Turn `pct` percent of the board into `type`, out of the classic pegs
       still standing (a board already full of specials gives what it has).
       Returns the pegs touched. */
    function convert(pct, type) {
      var pool = shuffle(classicPegs(true)), out = [];
      var n = Math.max(1, Math.round(BOARD_N * pct / 100));
      for (var i = 0; i < n && i < pool.length; i++) {
        setType(pool[i], type);
        pool[i].hide = true; pool[i].flash = 0;   // shown as brass until its orb lands (castFx)
        out.push(pool[i]);
      }
      recount();
      return out;
    }
    /* How many of each type stand on the board — what Unison and Rainbow read. */
    function recount() {
      typeCount = {};
      for (var i = 0; i < pegs.length; i++) {
        if (pegs[i].dead) continue;
        typeCount[pegs[i].type] = (typeCount[pegs[i].type] || 0) + 1;
      }
    }
    function kindsOnBoard() {
      var n = 0;
      for (var t in typeCount) if (t !== "classic" && !TYPES[t].bad && typeCount[t] > 0) n++;
      return n;
    }
    function neighbours(p, reach) {
      var out = [];
      for (var i = 0; i < pegs.length; i++) {
        var q = pegs[i];
        if (q === p || q.dead) continue;
        var dx = q.x - p.x, dy = q.y - p.y, d = dx * dx + dy * dy;
        if (d < reach * reach) out.push({ p: q, d: d });
      }
      out.sort(function (a, b) { return a.d - b.d; });
      return out;
    }

    /* The gates: five cells along the foot of the board — a jackpot in the
       middle, narrow, two mid gates beside it, two wide edge gates. A level
       may turn one or both edges into a malus; Jackpot rush widens the middle
       for one wave. */
    function buildGates() {
      var vals, frac = boost && boost.jackpotRush ? [0.21, 0.17, 0.24, 0.17, 0.21] : [0.24, 0.20, 0.12, 0.20, 0.24];
      if (gates) {                     // a resize or a widening: same values, new cells
        vals = [];
        for (var k = 0; k < 5; k++) vals.push(gates[k].val);
      } else {
        vals = [P.gate.edge, P.gate.mid, P.gate.jackpot, P.gate.mid, P.gate.edge];
        var malus = P.malusGates | 0;
        if (malus >= 1) vals[draw() < 0.5 ? 0 : 4] = P.gate.malus;
        if (malus >= 2) { vals[0] = P.gate.malus; vals[4] = P.gate.malus; }
      }
      gates = cellsOf(vals, frac, BL, BW);
    }
    /* Five cells across `w` from `x`, at the shares `frac` (the guide paints
       its own row with the same builder). */
    function cellsOf(vals, frac, x, w) {
      var out = [];
      for (var i = 0; i < 5; i++) {
        var cw = w * frac[i];
        out.push({ x: x, w: cw, cx: x + cw / 2, val: vals[i], flash: 0, jackpot: i === 2, edge: i === 0 || i === 4, i: i });
        x += cw;
      }
      return out;
    }
    function gateValue(g) {
      var v = g.val;
      if (jinx.penalty === g.i + 1 && v > 0) v = P.gate.malus;       // Bad exit
      if (boost.allIn && g.edge && v > 0) v = P.gate.malus;
      if (boost.gold) { if (v < 0) v = P.gate.edge; v *= Math.pow(2, boost.gold); }
      if (jinx.lid && g.jackpot) v = 0;                               // Lid
      if (jinx.house) v = v > 0 ? Math.round(v / 2) : v * 2;          // House edge
      return v;
    }

    /* --- the hand and the pile ---------------------------------------------
       A level deals one PILE, seeded by its number: the five cards of the
       opening hand, then one per wave to refill the slot just played. The
       cards a level introduces (`lv` equal to it) are always in the opening
       hand, and the hand always holds two peg cards, since a board of plain
       brass with nothing but multipliers on it is a hand with no play — and,
       once the Mult cards exist, one card that raises the Mult on its own
       (`mult`: the ones that need no other card to work), or a level dealt
       none of them is a different game from the one beside it. Echo and
       Mirror are peg cards that copy ANOTHER special: on a plain board they
       are brass, so they never count toward the two. */
    var COPIER = { echo: true, mirror: true };
    function buildPile() {
      var cap = levelCap(), pool = [], fresh = [], i, k;
      for (i = 0; i < CARD_KEYS.length; i++) {
        k = CARD_KEYS[i];
        if (CARDS[k].lv > cap) continue;
        if (CARDS[k].lv === (CONFIG.level | 0)) fresh.push(k); else pool.push(k);
      }
      var size = 5 + (P.waves - 1), out = shuffle(fresh.slice());
      while (out.length < size && pool.length) {
        var tot = 0;
        for (i = 0; i < pool.length; i++) tot += CARDS[pool[i]].w;
        var r = draw() * tot;
        for (i = 0; i < pool.length; i++) { r -= CARDS[pool[i]].w; if (r <= 0) break; }
        i = Math.min(i, pool.length - 1);
        out.push(pool[i]); pool.splice(i, 1);
      }
      guarantee(out, fresh.length, function (k) { return CARDS[k].kind === "peg" && !COPIER[k]; }, 2, pool);
      if (cap >= 2) guarantee(out, fresh.length, function (k) { return !!CARDS[k].mult; }, 1, pool,
                             function (k) { return CARDS[k].kind === "peg"; });
      return { opening: out.slice(0, 5), rest: out.slice(5), fresh: fresh };
    }
    /* At least `need` cards of the opening hand pass `ok`: swapped in from
       further down the pile, or else drawn from what the pile left out. A
       card the level introduces is never the one swapped away, nor one that
       `protect` holds on to. */
    function guarantee(out, keep, ok, need, pool, protect) {
      var have = 0, i, j;
      for (i = 0; i < 5 && i < out.length; i++) if (ok(out[i])) have++;
      for (j = 4; j >= keep && have < need; j--) {
        if (ok(out[j]) || (protect && protect(out[j]))) continue;
        var from = -1;
        for (i = 5; i < out.length; i++) if (ok(out[i])) { from = i; break; }
        if (from >= 0) { var t = out[j]; out[j] = out[from]; out[from] = t; have++; continue; }
        for (i = 0; i < pool.length; i++) if (ok(pool[i])) { out[j] = pool[i]; pool.splice(i, 1); have++; break; }
      }
    }
    /* The endless run never runs out of cards: when the pile is down to its
       last few, another round of the WHOLE collection is dealt behind it, by
       the same weights, leaving out the cards already in the hand or in the
       pile so that a refill is never the card just played. */
    function topUpPile() {
      var have = {}, pool = [], i, k, tot, r;
      for (i = 0; i < hand.length; i++) if (hand[i].key) have[hand[i].key] = true;
      for (i = 0; i < pile.length; i++) have[pile[i]] = true;
      for (i = 0; i < CARD_KEYS.length; i++) if (!have[CARD_KEYS[i]]) pool.push(CARD_KEYS[i]);
      while (pool.length) {
        tot = 0;
        for (i = 0; i < pool.length; i++) tot += CARDS[pool[i]].w;
        r = draw() * tot;
        for (i = 0; i < pool.length; i++) { r -= CARDS[pool[i]].w; if (r <= 0) break; }
        i = Math.min(i, pool.length - 1);
        pile.push(pool[i]); pool.splice(i, 1);
      }
    }
    function slot(key) { return { key: key, used: !key, pop: key ? 1 : 0, dx: 0, dy: 0, recall: null }; }
    /* Before a wave: every slot played is dealt again — the card Recall asked
       back, or the next one off the pile, or nothing once the pile is out. */
    function refill() {
      if (endlessOn && pile.length < 5) topUpPile();
      for (var i = 0; i < 5; i++) {
        var s = hand[i];
        if (!s.used) continue;
        var k = s.recall || pile.shift();
        if (k) hand[i] = slot(k);
      }
    }
    function cardX(i) {
      var total = 5 * CARD_W + 4 * CARD_GAP;
      return (view.w - total) / 2 + i * (CARD_W + CARD_GAP);
    }
    function cardAt(p) {
      if (p.y < DECK_Y - 10 || p.y > DECK_Y + CARD_H + 10) return -1;
      for (var i = 0; i < 5; i++) {
        var x = cardX(i);
        if (p.x >= x - 6 && p.x <= x + CARD_W + 6) return i;
      }
      return -1;
    }

    /* --- the mult ------------------------------------------------------------
       (1 + every +Mult in force) x every xMult in force. The +Mult of a wave
       (Midas, Fever, Domino) dies with the wave; the round's (Martyr, Shards,
       Hoarder, Rainbow) stays. */
    function mult() {
      var add = roundAdd + waveAdd + (charm.collector || 0) * 0.5 * played + (charm.rainbow || 0) * kindsOnBoard();
      return Math.min(jinx.ceiling ? CEILING : MULT_CAP, Math.max(1, (1 + add) * waveX * roundX));
    }

    /* --- lifecycle -------------------------------------------------------- */
    function reset() {
      BAND = bandFor();
      Art.backdrop(BAND.scene);
      seed = ((CONFIG.level | 0) * 7919 + 12345) >>> 0;
      boost = freshBoost(); jinx = freshJinx();
      geometry();
      buildSprites();
      buildBackground();
      buildPegs(); recount();
      gates = null; buildGates();
      var deal = buildPile();
      hand = []; for (var i = 0; i < 5; i++) hand.push(slot(deal.opening[i]));
      pile = deal.rest;
      struck = []; bars = []; booms = []; charmKeep = null; waveT = 0; busted = 0; bustT = -9; omen = null;
      endlessOn = isEndless(); jinxSet = []; jinxQ = []; jinxHold = 0.9; missedWave = null; hudDirty = false;
      buildPlan();
      balls = []; spawnQ = []; pend = []; arcs = []; ballId = 0; burnt = 0;
      score = 0; hits = 0; gateScore = 0; waveScore = 0; bestWave = 0; bestMult = 1;
      wave = 0; charm = {}; charmOrder = []; lastPlayed = null; played = 0;
      waveAdd = 0; waveX = 1; roundAdd = 0; roundX = 1; fireBonus = 0; milestone = 0; boomT = -9;
      ended = false; goalHit = false; deckShake = 0; acc = 0; sfxT = 0; sfxAt = {}; tAnim = 0;
      tapX = view.w / 2; drag = null; ghost = null; closeZoom();
      orbs = []; castFrom = { x: tapX, y: BOARD_TOP }; castWord = null; chute = null;
      chipWait = {}; chipPop = {}; multHold = null; multWait = 0;
      target = goalOf();
      setState("choose");
      HUD.setScoreNow(0);
      hudWave(1);
      HUD.setRight(fmtMult(1), CONFIG.copy.multLabel);
      announceWave(1);
      if (deal.fresh.length) {
        var names = [];
        for (var f = 0; f < deal.fresh.length; f++) names.push(Lang.t(CARDS[deal.fresh[f]].name));
        Notify.say(deal.fresh.length > 1 ? "New cards" : "New card", { sub: names.join(", "), kind: "rare", icon: "sparkles",
                                                                     guide: "kind-" + CARDS[deal.fresh[0]].kind });
      }
      // a malus gate on the board: named the first time one is met
      var mal = 0;
      for (var gi = 0; gi < 5; gi++) if (gates[gi].val < 0) mal++;
      if (mal) Notify.learn("malus");
      Music.play(CONFIG.level ? BAND.music : null);
    }
    function freshBoost() {
      return { double: 0, gold: 0, extra: 0, twins: 0, heavy: 0, ghost: 0, goldBall: 0, bouncy: 0,
               molten: 0, cryo: 0, overcharge: 0, rain: 0, combo: 0, fever: 0, chain: 0,
               thermal: 0, encore: 0, jackpotRush: 0, allIn: 0 };
    }
    /* The motor lays the frame out before any round exists (the intro, a turn
       of the device on the menu): nothing to move then — reset() builds the
       board from Layout when the round starts. */
    function onResize() {
      if (!rows) return;
      geometry();
      placePegs();
      buildGates();
      buildSprites();
      buildBackground();
    }
    /* The jinxes of ONE wave (and of the turn before it): flags like the
       wave cards' own (freshBoost), spent with the wave. "penalty" is the
       exit turned, plus one, "lock" the slot chained, plus one, "wind" the
       side it blows to, "curse" the balls still to curse. */
    function freshJinx() {
      return { short: 0, lid: 0, wind: 0, penalty: 0, fuse: 0, blind: 0, curse: 0, lock: 0,
               razor: 0, ceiling: 0, hush: 0, house: 0, tax: 0 };
    }
    function setState(s) { state = s; stateT = 0; }
    function ballsInWave() { return Math.max(3, (P.balls | 0) + boost.extra - SHORT_BALLS * jinx.short); }
    function classicPts() { return P.pegValue * Math.pow(2, boost.double); }

    /* --- input --------------------------------------------------------------
       A card is played in one gesture: pressed in the hand, carried over the
       board, let go where the wave should fall from. Let go anywhere else and
       it springs back to its slot. A TAP on a card — pressed and let go
       without moving — opens it at full size, and so does a tap on a charm in
       force; the next tap anywhere puts it away. */
    function clampX(x) { return clamp(x, BL + 40, BR - 40); }
    function overBoard(p) { return p.y >= BOARD_TOP - 30 && p.y <= GATE_TOP; }
    function refuse(word) {
      deckShake = 0.45;
      word = word || "Drag a card onto the board";
      Sound.clip("bad", 0.25, 1.4);
    }
    function onDown(p) {
      if (zoom) { closeZoom(); return; }
      if (ended) return;
      var i = cardAt(p), c = charmAt(p), jx = jinxAt(p);
      /* a jinx's token opens its page of the guide (the web build's): what a
         jinx does is written once, there */
      if (jx) { if (window.__GUIDE__ && window.__GUIDE__.open) window.__GUIDE__.open("jinx-" + jx); return; }
      if (c) { openZoom(c, { x: chipX(charmOrder.indexOf(c)), y: CHARM_Y, w: CHIP }); return; }
      if (i >= 0 && hand[i].key && !hand[i].used) {
        if (state === "choose") {
          drag = { i: i, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, k: 1, tilt: 0 };
          hand[i].dx = 0; hand[i].dy = 0;
          Sound.clip("card", 0.3, 1.35);
        } else openZoom(hand[i].key, handRect(i));
        return;
      }
      if (state === "choose" && overBoard(p)) refuse();
    }
    function onMove(p) {
      if (!drag) return;
      drag.tilt = clamp(drag.tilt + (p.x - drag.x) * 0.004, -0.25, 0.25);
      drag.x = p.x; drag.y = p.y;
      if (Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 14) drag.moved = true;
    }
    function onUp(p) {
      if (!drag) return;
      var d = drag, s = hand[d.i];
      drag = null;
      if (!d.moved) {
        if (s.back) refuse(); else openZoom(s.key, handRect(d.i));   // a card face down is not read
        return;
      }
      if (state === "choose" && overBoard(p) && playCard(d.i, clampX(p.x), d)) return;
      // back to the slot, from where the finger let it go
      s.dx = d.x - (cardX(d.i) + CARD_W / 2);
      s.dy = d.y - 20 - (DECK_Y + CARD_H / 2);
    }

    /* --- the cards ------------------------------------------------------- */
    /* Three cards can be refused, and are refused BEFORE they are spent: Last
       call before the last wave, Copy and Recall with nothing to copy. */
    function playCard(i, x, d) {
      var s = hand[i], key = s.key, def = CARDS[key];
      if (s.lock) { refuse(); Notify.say("Card locked", { kind: "warn", icon: "lock", key: "locked", guide: "jinx-lock" }); return false; }
      if (key === "lastCall" && !endlessOn && wave + 1 !== P.waves) { refuse("Keep it for the last wave"); return false; }
      if (def.kind === "meta" && !lastPlayed) { refuse("No card played yet"); return false; }
      // the jinxes of the turn (Blindfold, Padlock) end with the card played
      for (var hs = 0; hs < 5; hs++) { hand[hs].back = false; hand[hs].lock = false; }
      jinx.blind = 0; jinx.lock = 0;
      var m0 = mult(), g0 = [];
      for (var q = 0; q < 5; q++) g0.push(gateValue(gates[q]));
      s.used = true; s.pop = 1; played++;
      tapX = x;
      ghost = { key: key, x: d.x, y: d.y - 20, k: d.k, t: 0 };
      castFrom = { x: d.x, y: d.y - 20 };
      Fx.burst(castFrom.x, castFrom.y, { color: [def.color, "#ffffff"], count: 18, speed: 300, life: .45, grav: 0, size: 4 });
      Fx.ring(castFrom.x, castFrom.y, { from: 20, to: 120, color: def.color, width: 6, life: .4 });
      if (key === "blueprint") { castFx(lastPlayed, apply(lastPlayed), i, g0); Fx.flash("#ffffff", 0.15); }
      else if (key === "recycler") { s.recall = lastPlayed; castFx(key, [], i, g0); }
      else { castFx(key, apply(key), i, g0); lastPlayed = key; }
      if (Math.abs(mult() - m0) > 1e-6) multOrb(def.color, m0);
      /* The card's name and what it does are called once its orbs have
         landed, as the wave leaves (dropWave): during the cast the board, the
         gates and the charm strip are where the effect is SEEN, and a poster
         over them would hide it. */
      castWord = { word: key === "blueprint" || key === "recycler" ? Lang.t(def.name) + ": " + Lang.t(CARDS[lastPlayed].name) : def.name,
                   sub: descOf(key), kind: def.kind };
      Sound.clip("card", 0.6, 1);
      /* a charm met for the first time: its guide page says that it stays,
         which the card's own callout does not (a trick's callout names what
         it copied) */
      if (def.kind === "charm") Notify.learn("kind-charm");
      setState("cast");
      return true;
    }
    /* What a card DOES, apart from being played — so Copy can do it again.
       Returns the pegs it turned; what the player SEES of it is castFx's. */
    function apply(key) {
      var def = CARDS[key], touched = [];
      if (def.kind === "peg") touched = convert(def.pct, key);
      else if (def.kind === "charm") {
        var C = charmKeep || charm;     // a charm played under Hush joins the sleepers
        if (!C[key]) { charmOrder.push(key); chipWait[key] = true; }
        C[key] = (C[key] || 0) + 1;
      } else switch (key) {
        case "double": boost.double++; break;
        case "gold":   boost.gold++; break;
        case "balls":  boost.extra += def.n; break;
        case "lastCall": waveX *= 3; break;
        case "allIn":  boost.allIn++; waveX *= 2; break;
        case "jackpotRush": boost.jackpotRush++; buildGates(); break;
        default:       boost[key]++;
      }
      return touched;
    }

    /* --- the cast: a card seen doing what it does ------------------------------
       A card let go over the board sends its effect out as ORBS of its colour,
       each one flying from where the card was dropped to what it changes: a
       peg it turns (which keeps its brass face until the orb lands), a gate,
       the chute the wave leaves from, the charm strip, the slot a card comes
       back to, or the Mult pill in the HUD, which holds its old figure until
       its orb arrives — and so does a gate's value. A card that changes the whole board lands one orb in
       the middle of it, and a ripple runs out through every peg it touches.
       The wave waits for the last orb (update, "cast"). */
    function orb(x1, y1, color, delay, land, size) {
      var x0 = castFrom.x, y0 = castFrom.y, dx = x1 - x0, dy = y1 - y0;
      var d = Math.sqrt(dx * dx + dy * dy) || 1, bend = Rand.range(-0.3, 0.3) * d;
      orbs.push({ x0: x0, y0: y0, x1: x1, y1: y1, x: x0, y: y0, tail: [],
                  cx: (x0 + x1) / 2 - dy / d * bend, cy: (y0 + y1) / 2 + dx / d * bend,
                  t: -delay, dur: 0.3 + d / 2400, c: color, k: size || 1, land: land });
    }
    function castFx(key, touched, slotI, g0) {
      var def = CARDS[key], c = def.color, k;
      if (def.kind === "peg") {
        for (k = 0; k < touched.length; k++) orb(touched[k].x, touched[k].y, c, k * 0.06, pegLands(touched[k], c, k));
      } else if (def.kind === "charm") {
        var at = chipX(charmOrder.indexOf(key));
        orb(at, CHARM_Y, c, 0, function () {
          chipWait[key] = false; chipPop[key] = 1;
          Fx.burst(at, CHARM_Y, { color: [c, "#ffd700", "#ffffff"], count: 16, speed: 240, life: .5, grav: 0, size: 4 });
          Fx.ring(at, CHARM_Y, { from: 10, to: 70, color: "#ffd700", width: 4, life: .4 });
          Sound.clip("zap", 0.4, 1.2);
        }, 1.3);
      } else if (key === "recycler") {
        var sx = cardX(slotI) + CARD_W / 2, sy = DECK_Y + CARD_H / 2;
        orb(sx, sy, c, 0, function () {
          Fx.ring(sx, sy, { from: 20, to: 110, color: c, width: 5, life: .45 });
          Fx.burst(sx, sy, { color: [c, "#ffffff"], count: 14, speed: 220, life: .5, grav: 0, size: 4 });
          Sound.clip("card", 0.5, 1.3);
        }, 1.2);
      } else if (key === "double" || key === "ghost") {
        var bx = BL + BW / 2, by = (ROW0_Y + rows[rows.length - 1][0].y) / 2;
        orb(bx, by, c, 0, function () {
          ripple(bx, by, function (p) { return p.type === "classic"; });
          Fx.ring(bx, by, { from: 30, to: BW * 0.75, color: c, width: 10, life: .6 });
          Fx.flash(c, 0.16);
          Sound.clip("zap", 0.5, 0.85);
        }, 1.6);
      } else if (key === "gold" || key === "allIn" || key === "jackpotRush") {
        for (k = 0; k < 5; k++) {
          var g = gates[k];
          if (!(key === "allIn" ? g.edge : key === "jackpotRush" ? g.jackpot : true)) continue;
          g.held = g0[k];
          orb(g.cx, GATE_TOP + GATE_H / 2, c, k * 0.05, gateLands(g, c, k));
        }
      } else if (key === "balls" || key === "rain") {
        var n = key === "balls" ? def.n : 5;
        for (k = 0; k < n; k++) {
          var cx = key === "rain" ? BL + 40 + (BW - 80) * ((k + 0.5) / n) : tapX;
          orb(cx, BOARD_TOP + 8, c, k * 0.05, chuteLands(cx, c, k === 0 && key === "balls" ? "+" + def.n : null), 0.7);
        }
      } else if (key !== "lastCall") {
        // every other wave card is carried by the balls of this wave: it charges the chute
        for (k = 0; k < 3; k++) orb(tapX, BOARD_TOP + 8, c, k * 0.07, chuteLands(tapX, c, null), 0.9);
      }
    }
    function pegLands(p, c, n) {
      return function () {
        p.hide = false; p.flash = 1;
        Fx.burst(p.x, p.y, { color: [c, "#ffffff"], count: 10, speed: 220, life: .5, grav: 200, size: 4 });
        Fx.ring(p.x, p.y, { from: 6, to: 44, color: c, width: 4, life: .35 });
        Sound.clip("split", 0.2, 0.9 + n * 0.05);
      };
    }
    function gateLands(g, c, n) {
      return function () {
        g.held = null; g.flash = 1;
        Fx.burst(g.cx, GATE_TOP + GATE_H / 2, { color: [c, "#ffffff"], count: 12, speed: 220, life: .5, grav: 300, size: 4 });
        Sound.clip("gate", 0.35, 1.1 + n * 0.05);
      };
    }
    function chuteLands(x, c, word) {
      return function () {
        chute = { c: c, t: 1 };
        Fx.ring(x, BOARD_TOP + 8, { from: 10, to: 80, color: c, width: 5, life: .4 });
        Fx.burst(x, BOARD_TOP + 8, { color: [c, "#ffffff"], count: 8, speed: 180, life: .4, grav: 200, size: 3 });
        Sound.clip("zap", 0.25, 1.3);
      };
    }
    /* Every peg `ok` passes lights up as a ring passes it, out from (x, y). */
    function ripple(x, y, ok) {
      for (var i = 0; i < pegs.length; i++) {
        var p = pegs[i];
        if (p.dead || !ok(p)) continue;
        var dx = p.x - x, dy = p.y - y;
        p.wait = 0.001 + Math.sqrt(dx * dx + dy * dy) / 1300;
      }
    }
    /* The Mult moved: an orb carries the change up to the HUD's pill, which
       keeps the figure it had until the orb lands there. */
    function multOrb(c, from) {
      if (multHold == null) multHold = from;
      multWait++;
      var h = hudSpot();
      orb(h.x, h.y, c, 0.15, function () {
        multWait = Math.max(0, multWait - 1);
        if (!multWait) multHold = null;
        HUD.punch(c);
        Fx.burst(h.x, h.y + 20, { color: [c, "#ffd166", "#ffffff"], count: 18, speed: 260, life: .5, grav: 300, size: 4 });
        Fx.shake(6, 0.15);
        Sound.clip("mult", 0.5, 1.15);
      }, 1.4);
    }
    /* The centre of the HUD's right pill (the Mult), in design px: the frame
       is the design space at 1:1, scaled as a whole. */
    function hudSpot() {
      var el = document.getElementById("hud-right"), fr = document.getElementById("frame");
      if (el && fr) {
        var a = el.getBoundingClientRect(), b = fr.getBoundingClientRect(), k = b.width / CONFIG.designWidth;
        if (a.width && k) return { x: (a.left + a.width / 2 - b.left) / k, y: (a.top + a.height / 2 - b.top) / k };
      }
      return { x: BR - 70, y: Layout.top - 60 };
    }
    function updateOrbs(dt) {
      for (var i = orbs.length - 1; i >= 0; i--) {
        var o = orbs[i];
        o.t += dt;
        if (o.t < 0) continue;
        var f = Math.min(1, o.t / o.dur), e = f * f * (3 - 2 * f), u = 1 - e;
        o.tail.unshift({ x: o.x, y: o.y });
        if (o.tail.length > 7) o.tail.pop();
        o.x = u * u * o.x0 + 2 * u * e * o.cx + e * e * o.x1;
        o.y = u * u * o.y0 + 2 * u * e * o.cy + e * e * o.y1;
        if (f >= 1) { orbs.splice(i, 1); if (o.land) o.land(); }
      }
    }
    /* An orb: a white core in a halo of its colour, and a fading tail —
       concentric fills, no shadowBlur. */
    function drawOrbs() {
      for (var i = 0; i < orbs.length; i++) {
        var o = orbs[i], j;
        if (o.t < 0) continue;
        for (j = o.tail.length - 1; j >= 0; j--) {
          ctx.fillStyle = rgba(o.c, 0.4 * (1 - j / o.tail.length));
          ctx.beginPath(); ctx.arc(o.tail[j].x, o.tail[j].y, (8 - j) * o.k, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = rgba(o.c, 0.22);
        ctx.beginPath(); ctx.arc(o.x, o.y, 20 * o.k, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(o.c, 0.75);
        ctx.beginPath(); ctx.arc(o.x, o.y, 11 * o.k, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(o.x, o.y, 5 * o.k, 0, Math.PI * 2); ctx.fill();
      }
    }

    /* --- the waves --------------------------------------------------------- */
    /* The left pill of the HUD. A round counts its five waves; the endless
       run counts the points banked in the wave against its quota, written
       like the game's other figures, under the wave's number. */
    function hudWave(n) {
      if (!endlessOn) { HUD.setLeft(n + "/" + P.waves, CONFIG.copy.waveLabel); return; }
      var banked = n === wave ? Math.max(0, waveScore) : 0;
      HUD.setLeft(fmtNum(banked) + "/" + fmtNum(quotaFor(n)), Lang.t(CONFIG.copy.waveLabel) + " " + n);
    }
    function dropWave() {
      wave++;
      waveScore = 0;
      chainLeft = CHAIN_BUDGET; encoreLeft = boost.encore;
      queueWave();
      // a spent bomb (or a mirror that was one) comes back armed with every wave
      for (var j = 0; j < pegs.length; j++) pegs[j].spent = false;
      hudWave(wave);
      /* over the hand, which waits through the wave: a small plate in the
         colour of the card's kind (.pk-cast in the SKIN) rather than a poster
         — the card is a reminder of what was just played, not an event — and
         silent: no shake over a board the wave is about to be read on */
      if (castWord) Pop.show("score", { word: castWord.word, sub: castWord.sub, at: deckSpot(view.w / 2), rot: 0,
                                        hold: 900, cls: "pk-cast pk-k-" + castWord.kind, silent: true });
      castWord = null;
      Sound.clip("drop", 0.55, 1);
      setState("drop");
    }
    function queueWave() {
      var n = ballsInWave();
      waveT = 0;
      jinx.curse = jinx.curse ? CURSED : 0;       // Encore drops its cursed balls again
      goldLeft = boost.goldBall * (1 + (charm.clover || 0));
      for (var i = 0; i < n; i++) {
        var x = boost.rain ? BL + 40 + (BW - 80) * ((i + 0.5) / n) + Rand.range(-20, 20) : tapX;
        spawnQ.push({ at: i * 0.11, x: x });
      }
    }
    function spawnBall(x) {
      var copies = 1 + boost.twins;
      for (var c = 0; c < copies && balls.length < MAX_BALLS; c++) {
        var b = {
          id: ballId++, r: boost.heavy ? BALL_R * 1.5 : BALL_R,
          x: clampX(x + (c - (copies - 1) / 2) * 26 + Rand.range(-14, 14)), y: BOARD_TOP + BALL_R + 2,
          vx: Rand.range(-60, 60), vy: 80,
          burn: boost.molten ? ALWAYS : 0, frozen: boost.cryo ? FROZEN_S * 1.5 : 0,
          charged: boost.overcharge ? ALWAYS : 0, gold: false,
          hits: 0, still: 0, touch: {}, trail: 0, split: false, warps: 0, last: null, dead: false,
          ax: 0, ay: 0, cursed: false, tar: 0, sunk: false
        };
        b.ax = b.x; b.ay = b.y;
        if (jinx.curse > 0) { b.cursed = true; jinx.curse--; }
        else if (goldLeft > 0) { b.gold = true; goldLeft--; }
        balls.push(b);
      }
    }
    function endWave() {
      if (encoreLeft > 0) {                // Encore: the same wave, once more
        encoreLeft--;
        queueWave();
        Sound.clip("drop", 0.55, 1.15);
        return;
      }
      if (waveScore > bestWave) bestWave = waveScore;
      /* THE QUOTA: the first wave of the endless run that banks less than its
         own ends it, on the spot — no jinx to undo, no card to deal. */
      if (endlessOn && waveScore < quotaFor(wave)) { missedWave = wave; setState("finish"); return; }
      // Wildfire: every fire peg lights a classic neighbour
      for (var w = 0; w < (charm.wildfire || 0); w++) {
        var fires = [];
        for (var i = 0; i < pegs.length; i++) if (pegs[i].type === "fire" && !pegs[i].dead) fires.push(pegs[i]);
        for (var f = 0; f < fires.length; f++) {
          var nb = neighbours(fires[f], PITCH_X * 1.3);
          for (var k = 0; k < nb.length; k++) {
            if (nb[k].p.type !== "classic" || nb[k].p.row === 0) continue;
            setType(nb[k].p, "fire");
            Fx.burst(nb[k].p.x, nb[k].p.y, { color: ["#ff7a1a", "#ffd166"], count: 8, speed: 160, life: .45, grav: -60, size: 3 });
            break;
          }
        }
        recount();
      }
      // the one-wave cards are spent, and the wave's jinxes with them
      var wide = boost.jackpotRush;
      endJinx();
      boost = freshBoost(); waveAdd = 0; waveX = 1;
      if (wide) buildGates();
      if (!endlessOn && wave >= P.waves) { setState("finish"); return; }
      setState("between");
    }
    function nextWave() {
      if (endlessOn) goalHit = false;       // the quota's own flourish comes once a wave
      hudWave(wave + 1);
      refill();
      /* THE JINX, if this wave has one: it strikes now, hand dealt and card
         not chosen yet, and the choice opens once it has landed (update,
         "jinx"). One the board cannot take (Tarnish with nothing to tarnish)
         gives its turn to a spare. */
      if (endlessOn) {
        /* no plan up front: this wave's jinxes are drawn as it comes, one
           after the other, each waiting for the last one's orbs */
        jinxQ = endlessStrikes();
        if (strikeNext()) return;
        announceWave(wave + 1);
        setState("choose");
        return;
      }
      var key = plan[wave + 1];
      if (key && !jinxOk(key)) key = spareJinx();
      if (key) { strikeJinx(key); setState("jinx"); return; }
      announceWave(wave + 1);
      setState("choose");
    }
    /* The wave is called while its card is being chosen, on a SLIM ribbon
       (.pk-wave in the SKIN) across the chute at the top of the board — the
       one band that is empty while no ball falls. It used to sweep a 210 px
       banner over the gates and the last rows, which is where the board is
       read before a card is dropped. Silent: the frame does not shake for a
       counter the HUD already holds. */
    function announceWave(n) {
      Pop.show("ribbon", { word: Lang.t("Wave") + " " + n + (endlessOn ? "" : "/" + P.waves), at: { x: view.w / 2, y: BOARD_TOP + 34 },
                           hold: 520, cls: "pk-wave", silent: true });
    }
    /* Where a callout goes while a wave is falling: over the hand, at the
       foot of the frame, the one band no ball reaches. */
    function deckSpot(x) { return { x: clamp(x, BL + 150, BR - 150), y: DECK_Y + CARD_H / 2 }; }

    /* --- the simulation ---------------------------------------------------- */
    function update(dt) {
      tAnim += dt;
      stateT += dt;
      if (hudDirty) { hudDirty = false; hudWave(wave); }
      if (deckShake > 0) deckShake -= dt;
      var i;
      for (i = 0; i < pegs.length; i++) {
        var pg = pegs[i];
        if (pg.wait > 0) { pg.wait -= dt; if (pg.wait <= 0) { pg.wait = 0; pg.flash = 0.8; } }
        if (pg.flash > 0) pg.flash = Math.max(0, pg.flash - dt * 4);
        if (pg.k0x || pg.k0y) { pg.kt += dt; if (pg.kt > 0.9) { pg.k0x = 0; pg.k0y = 0; pg.kt = 0; } }
      }
      updateOrbs(dt);
      updateOmen(dt);
      updateBooms(dt);
      for (i = 0; i < struck.length; i++) if (struck[i].pop > 0) struck[i].pop = Math.max(0, struck[i].pop - dt * 3);
      for (i = 0; i < bars.length; i++) if (bars[i].flash > 0) bars[i].flash = Math.max(0, bars[i].flash - dt * 4);
      if (chute && (chute.t -= dt * 0.6) <= 0 && state !== "cast") chute = null;
      for (var ck in chipPop) if (chipPop[ck] > 0) chipPop[ck] = Math.max(0, chipPop[ck] - dt * 3);
      var ease = Math.exp(-dt * 14);
      for (i = 0; i < 5; i++) {
        if (gates[i].flash > 0) gates[i].flash = Math.max(0, gates[i].flash - dt * 2.5);
        if (hand[i].pop > 0) hand[i].pop = Math.max(0, hand[i].pop - dt * 3);
        hand[i].dx *= ease; hand[i].dy *= ease;
      }
      for (i = arcs.length - 1; i >= 0; i--) { arcs[i].t -= dt; if (arcs[i].t <= 0) arcs.splice(i, 1); }
      if (drag) {
        drag.k += ((overBoard(drag) ? 0.62 : 1.08) - drag.k) * (1 - Math.exp(-dt * 16));
        drag.tilt *= Math.exp(-dt * 8);
      }
      if (ghost) { ghost.t += dt; if (ghost.t > 0.3) ghost = null; }
      if (ended) return;
      watchMult();
      if (state === "cast") {
        if (stateT > CAST_S && !orbs.length) dropWave();
      } else if (state === "drop") {
        // the chute lets the wave go one ball at a time
        for (i = 0; i < spawnQ.length; i++) spawnQ[i].at -= dt;
        while (spawnQ.length && spawnQ[0].at <= 0) spawnBall(spawnQ.shift().x);
        runPending(dt);
        acc += dt;
        var n = 0;
        while (acc >= PH.step && n < 12) { substep(PH.step); acc -= PH.step; n++; }
        if (n === 12) acc = 0;
        // the last guard against a wave that would never end: its balls burn out
        waveT += dt;
        if (waveT > WAVE_MAX_S && balls.length && !spawnQ.length) { burnOut(balls.pop()); waveT -= 0.12; }
        if (!spawnQ.length && !balls.length && !pend.length) endWave();
      } else if (state === "between") {
        if (stateT > 0.7) nextWave();
      } else if (state === "jinx") {
        if (stateT > jinxHold && !orbs.length && !omen) {
          if (jinxQ.length && strikeNext()) return;
          announceWave(wave + 1); setState("choose");
        }
      } else if (state === "finish") {
        if (stateT > 0.9) endRun(CONFIG.copy.gameOver);
      }
    }
    /* The Mult pill, and the milestones it crosses — the moment a combination
       starts to break the game deserves to be called. */
    function watchMult() {
      var m = multHold != null ? multHold : mult();
      // a Mult under a Tax or a Ceiling wears the jinx's own pill (.hud-pill.jinx in the SKIN)
      HUD.setRight(fmtMult(m), CONFIG.copy.multLabel,
                   multHold == null && (jinx.tax || jinx.ceiling) ? "jinx" : m >= 10 ? "hot" : "");
      if (m > bestMult) bestMult = m;
      while (milestone < MILESTONES.length && m >= MILESTONES[milestone]) {
        Pop.show("streak", { word: Lang.t("Mult x") + MILESTONES[milestone], at: deckSpot(view.w / 2), hold: 600 });
        Sound.clip("mult", 0.5, 1 + milestone * 0.06);
        HUD.punch("#ffd166");
        milestone++;
      }
    }
    /* Chained triggers (an arc, a domino) land a beat after their cause, so a
       chain reads as a chain rather than as one flash. */
    function later(t, fn) {
      if (chainLeft <= 0) return;
      chainLeft--;
      pend.push({ t: t, fn: fn });
    }
    function runPending(dt) {
      for (var i = 0; i < pend.length; i++) pend[i].t -= dt;
      var guard = 40;
      while (guard-- > 0) {
        var k = -1;
        for (var j = 0; j < pend.length; j++) if (pend[j].t <= 0) { k = j; break; }
        if (k < 0) break;
        var e = pend.splice(k, 1)[0];
        e.fn();
      }
    }

    function substep(h) {
      var i, j, b;
      var e0 = boost.bouncy ? 0.75 : PH.peg;
      var maxHits = (jinx.fuse ? FUSE_HITS : P.ballHits) * (boost.bouncy ? 2 : 1);
      for (i = balls.length - 1; i >= 0; i--) {
        b = balls[i];
        if (b.dead) { balls.splice(i, 1); lost(b); continue; }       // caught by a mine's blast
        if (b.tar > 0) b.tar -= h;
        if (jinx.wind) b.vx += jinx.wind * WIND_ACC * h;
        // the heats wear off
        if (b.burn > 0) b.burn -= h;
        if (b.frozen > 0) b.frozen -= h;
        if (b.charged > 0) b.charged -= h;
        // gravity, halved for a frozen ball
        b.vy += PH.gravity * h * (b.frozen > 0 ? 0.5 : 1);
        // magnet pegs pull
        pullMagnets(b, h);
        // a charged ball pulls the others
        if (b.charged > 0) {
          for (j = 0; j < balls.length; j++) {
            var o = balls[j]; if (o === b) continue;
            var dx = b.x - o.x, dy = b.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
            if (d > 0 && d < MAGNET_REACH) {
              var s = (1 - d / MAGNET_REACH) * MAGNET_PULL * h;
              o.vx += dx / d * s; o.vy += dy / d * s;
            }
          }
        }
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (sp > PH.maxSpeed) { b.vx *= PH.maxSpeed / sp; b.vy *= PH.maxSpeed / sp; }
        var sm = b.frozen > 0 ? 0.55 : 1;
        b.x += b.vx * h * sm; b.y += b.vy * h * sm;
        // walls
        if (b.x - b.r < BL) { b.x = BL + b.r; b.vx = Math.abs(b.vx) * PH.wall; if (jinx.razor) b.dead = true; }
        if (b.x + b.r > BR) { b.x = BR - b.r; b.vx = -Math.abs(b.vx) * PH.wall; if (jinx.razor) b.dead = true; }
        if (b.y - b.r < BOARD_TOP - 40) { b.y = BOARD_TOP - 40 + b.r; b.vy = Math.abs(b.vy) * PH.wall; }
        // pegs, then the bars of a barrier
        if (!b.dead) collidePegs(b, e0);
        if (b.dead) { balls.splice(i, 1); lost(b); continue; }
        if (bars.length) collideBars(b);
        // the gate band
        if (b.y > GATE_TOP + b.r) { collect(b); balls.splice(i, 1); continue; }
        /* A JAMMED BALL. It is judged on where it IS, not on how fast it
           goes: a ball wedged between a wall and a peg trembles at speed
           without ever leaving, and a speed test never saw it. */
        var jx = b.x - b.ax, jy = b.y - b.ay;
        if (jx * jx + jy * jy > JAM_R * JAM_R) { b.ax = b.x; b.ay = b.y; b.still = 0; }
        else if ((b.still += h) > JAM_S) { b.still = 0; unjam(b); b.ax = b.x; b.ay = b.y; }
        // a ball that will never stop bouncing
        if (b.hits >= maxHits) { burnOut(b); balls.splice(i, 1); continue; }
      }
      // ball on ball: equal masses, elastic — and Spread passes the charge on
      for (i = 0; i < balls.length; i++) {
        for (j = i + 1; j < balls.length; j++) {
          var a = balls[i], c = balls[j];
          var ex = c.x - a.x, ey = c.y - a.y, d2 = ex * ex + ey * ey, rr = a.r + c.r;
          if (d2 >= rr * rr || d2 === 0) continue;
          if (charm.contagion) {
            if (a.charged > 0 && c.charged < a.charged) c.charged = a.charged;
            else if (c.charged > 0 && a.charged < c.charged) a.charged = c.charged;
          }
          var dist = Math.sqrt(d2), nx = ex / dist, ny = ey / dist, depth = rr - dist;
          a.x -= nx * depth / 2; a.y -= ny * depth / 2;
          c.x += nx * depth / 2; c.y += ny * depth / 2;
          var rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
          if (rel <= 0) continue;
          a.vx -= rel * nx; a.vy -= rel * ny;
          c.vx += rel * nx; c.vy += rel * ny;
        }
      }
    }

    function pullMagnets(b, h) {
      var r0 = Math.floor((b.y - ROW0_Y) / PITCH_Y);
      for (var r = Math.max(0, r0 - 2); r <= Math.min(rows.length - 1, r0 + 2); r++) {
        var row = rows[r];
        for (var c = 0; c < row.length; c++) {
          var p = row[c], vx = p.type === "vortex";
          if ((p.type !== "magnet" && !vx) || p.dead || p.off || p.hide) continue;
          var reach = vx ? VORTEX_REACH : MAGNET_REACH;
          var dx = p.x - b.x, dy = p.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < reach && d > 0) {
            var s = (1 - d / reach) * (vx ? VORTEX_PULL : MAGNET_PULL) * h;
            b.vx += dx / d * s; b.vy += dy / d * s;
          }
        }
      }
    }

    /* Circle against circle, the ball pushed out by the whole overlap and its
       velocity reflected off the normal — a peg never moves. One hit per
       CONTACT: the peg is remembered while the two overlap and forgotten the
       moment they part, so a ball resting on a peg does not score every step.
       A hit may destroy the ball (a spike) or move it (a portal): the scan
       stops there. */
    function collidePegs(b, e0) {
      var r0 = Math.floor((b.y - ROW0_Y) / PITCH_Y);
      for (var r = Math.max(0, r0 - 1); r <= Math.min(rows.length - 1, r0 + 1); r++) {
        var row = rows[r];
        for (var c = 0; c < row.length; c++) {
          var p = row[c];
          if (p.dead || p.ghost || (boost.ghost && p.type === "classic")) continue;
          var dx = b.x - p.x, dy = b.y - p.y, rr = b.r + p.r, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) { if (b.touch[p.id]) delete b.touch[p.id]; continue; }
          var d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, depth = rr - d;
          b.x += nx * depth; b.y += ny * depth;
          var dot = b.vx * nx + b.vy * ny;
          var bump = p.type === "bumper" && !p.off;
          var e = bump ? PH.bumper : p.type === "rust" ? 0.2 : e0;
          if (dot < 0) { b.vx -= (1 + e) * dot * nx; b.vy -= (1 + e) * dot * ny; }
          if (bump) {
            var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
            if (sp < PH.bumperKick) { var k = PH.bumperKick / Math.max(sp, 1); b.vx *= k; b.vy *= k; }
          }
          if (!b.touch[p.id]) {
            b.touch[p.id] = true;
            var warps = b.warps;
            strike(p, b, 0);
            if (b.dead || b.sunk || b.warps !== warps) return;
          }
        }
      }
      // anything remembered from two rows away is long out of contact
      for (var id in b.touch) if (Math.abs(pegs[id].y - b.y) > PITCH_Y * 2) delete b.touch[id];
    }

    /* --- a hit ----------------------------------------------------------------
       strike() is a peg being TRIGGERED — by a ball, or by nothing (b null)
       when an arc or a chain reaches it. A Mirror borrows the type of the
       special beside it and an Echo the last special the ball touched; Reverb
       runs the whole effect again. */
    function strike(p, b, depth) {
      var type = p.type;
      if (TYPES[type].bad && !p.hide) {       // a jinx peg: it pays nothing and does its harm
        if (b) { b.hits++; hits++; tick(b); }
        jinxHit(p, b, type);
        p.flash = 1;
        return;
      }
      if (p.off || p.hide) type = "classic";  // put out by a Blackout, or not turned yet
      else if (type === "mirror") type = mirrorOf(p);
      else if (type === "echo") type = (b && b.last) || "classic";
      if (b) { b.hits++; hits++; tick(b); }
      var reps = type !== "classic" ? 1 + (charm.reverb || 0) : 1;
      p.blew = false;
      for (var r = 0; r < reps; r++) effect(p, b, type, depth, r);
      if (b && type !== "classic" && p.type !== "echo") b.last = type;
      p.flash = 1;
    }
    /* The peg's voice. Every contact is the same dry dice tick — echomaze's
       wall, cut down to its attack so it lands ON the hit — and the power of
       the peg rides over it as a short accent instead of replacing it: the
       board always clicks, a special always sounds like itself. The tick
       climbs with the ball's run of hits, a ball chattering down the pins, on
       a jitter so twenty in a row never ring as one; ticks and accents are
       rate-limited to what an ear can separate, the accents each on their own
       clock so a fire peg never swallows the ice one beside it. */
    function tick(b) {
      if (tAnim - sfxT < 0.05) return;
      sfxT = tAnim;
      Sound.clip("hit", 0.26, 0.94 + 0.025 * Math.min(b.hits, 14) + Rand.range(0, 0.08));
    }
    function accent(snd, vol, rate, always) {
      if (!always && tAnim - (sfxAt[snd] || -1) < 0.08) return;
      sfxAt[snd] = tAnim;
      Sound.clip(snd, vol, rate);
    }
    function mirrorOf(p) {
      var nb = neighbours(p, PITCH_X * 1.5);
      for (var i = 0; i < nb.length; i++) {
        var t = nb[i].p.type;
        if (t !== "classic" && t !== "mirror" && t !== "echo" && !TYPES[t].bad) return t;
      }
      return "classic";
    }
    function effect(p, b, type, depth, rep) {
      var T = TYPES[type], base = T.mul * P.pegValue, color = T.color, tier = 0, snd = null, vol = 0.3, rate = 1;
      var V = P.pegValue;
      if (type === "classic") base = classicPts();
      switch (type) {
        case "bomb":
          // spent for the wave once it blew — but Reverb's passes over the hit
          // that blew it blow it again (and Chain reaction counts every blast)
          if (p.spent && !(rep && p.blew)) { base = classicPts(); color = TYPES.classic.color; }
          else { p.blew = true; blast(p, depth); tier = 3; snd = "boom"; vol = 0.75; }
          break;
        case "fire":
          base += fireBonus;
          if (charm.pyro && rep === 0) fireBonus += charm.pyro * V / 10;
          if (b && rep === 0) {
            if (b.frozen > 0) { if (boost.thermal) shock(p, depth); b.frozen = 0; }
            else b.burn = Math.max(b.burn, BURN_S);
          }
          snd = "fire"; rate = Rand.range(0.95, 1.1);
          break;
        case "ice":
          if (b && rep === 0) {
            if (b.burn > 0) { if (boost.thermal) shock(p, depth); if (!boost.molten) b.burn = 0; }
            else b.frozen = Math.max(b.frozen, FROZEN_S);
            if (charm.snowball && b.frozen > 0) b.r = Math.min(MAX_BALL_R, b.r + 1.5 * charm.snowball);
          }
          snd = "ice"; rate = Rand.range(1.0, 1.2);
          break;
        case "magnet":
          if (b) b.charged = Math.max(b.charged, CHARGED_S);
          snd = "magnet"; rate = Rand.range(0.95, 1.1);
          break;
        case "bumper":
          snd = "bump"; vol = 0.36; rate = Rand.range(0.92, 1.12);
          break;
        case "prism":
          if (b && !b.split && rep === 0) split(b);
          snd = "split"; rate = Rand.range(0.95, 1.15);
          break;
        case "lightning":
          if (depth < MAX_DEPTH) arc(p, depth);
          snd = "arc"; rate = Rand.range(0.9, 1.2);
          break;
        case "lucky":
          if (draw() < Math.min(1, 0.25 * (1 + (charm.clover || 0)))) { base *= 10; tier = 3; snd = "lucky"; vol = 0.5; color = "#5be37a"; }
          break;
        case "glass":
          if (rep === 0 && ++p.cracks >= 3) shatter(p);
          snd = "ice"; vol = 0.26; rate = 1.5;
          break;
        case "golden":
          waveAdd += 0.1; tier = 1; snd = "golden"; rate = Rand.range(1.0, 1.12);
          break;
        case "portal":
          if (b && b.warps < 3 && rep === 0) warp(b);
          snd = "warp"; vol = 0.4;
          break;
        case "spike":
          if (b) b.dead = true;
          tier = 3; snd = "spike"; vol = 0.5;
          break;
      }
      if (boost.fever && type !== "classic") waveAdd += 0.1 * boost.fever;
      if (charm.unison && type !== "classic" && (typeCount[type] || 0) >= BOARD_N / 2) base *= 1 + charm.unison;
      var add = 0, m = 1;
      if (b) {
        add = ((b.burn > 0 ? BURN_ADD : 0) + (b.frozen > 0 ? FROZEN_ADD : 0) + (boost.heavy ? 0.5 : 0)) * V;
        if (b.charged > 0) m *= 2;
        if (b.gold) m *= 5;
        if (boost.combo) m *= 1 + 0.1 * boost.combo * b.hits;
      }
      var pts = Math.round((base + add) * m * mult());
      if (tier === 0 && (m > 1 || add > 0 || type !== "classic")) tier = 1;
      if (b && b.cursed) { pts = -pts; color = JINX.curse.color; }      // a cursed ball takes what it would give
      addScore(pts);
      Pop.text(p.x, p.y - p.r - 6, (pts < 0 ? "" : "+") + fmtNum(pts), { color: color, size: tier === 3 ? 30 : 22, life: 0.6, tier: tier });
      if (type !== "classic" || m > 1) {
        Fx.burst(p.x, p.y, { color: [color, "#ffffff"], count: tier === 3 ? 24 : 6, speed: tier === 3 ? 520 : 200, life: .45, grav: 300, size: 3 });
      }
      // a bomb, a spike and a lucky hit are rare and they are the news: never held
      if (snd) accent(snd, vol, rate, snd === "boom" || snd === "spike" || snd === "lucky");
    }
    function addScore(pts) {
      score = Math.max(0, score + pts);
      waveScore += pts;
      HUD.setScore(score);
      if (endlessOn) {
        hudDirty = true;            // the pill is rewritten once a frame (update), not once a hit
        if (!goalHit && waveScore >= quotaFor(wave)) {
          goalHit = true;
          Pop.show("perfect", { word: "Quota reached", at: deckSpot(view.w / 2), hold: 900 });
          Overlay.vignette("#ffb830", 0.7, 700);
          Sound.clip("goal", 0.4, 1);
        }
      } else if (!goalHit && score >= target) {
        goalHit = true;
        Pop.show("perfect", { word: "Objective reached", at: deckSpot(view.w / 2), hold: 900 });
        Overlay.vignette("#ffb830", 0.7, 700);
        Sound.clip("goal", 0.4, 1);
      }
    }

    /* Throw every ball inside the reach out of it. */
    function throwBalls(p) {
      for (var i = 0; i < balls.length; i++) {
        var b = balls[i], dx = b.x - p.x, dy = b.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > BLAST_REACH) continue;
        if (d < 1) { dx = 0; dy = -1; d = 1; }
        b.vx = dx / d * BLAST_SPEED; b.vy = dy / d * BLAST_SPEED;
        b.touch = {};
      }
      for (var j = 0; j < pegs.length; j++) {
        var q = pegs[j], qx = q.x - p.x, qy = q.y - p.y;
        if (qx * qx + qy * qy < BLAST_REACH * BLAST_REACH) q.flash = 1;
      }
    }
    /* Every explosion — a bomb, a domino, a thermal shock — goes through
       here, which is where Chain reaction multiplies. */
    function explode(p, color, bust) {
      throwBalls(p);
      if (boost.chain) waveX *= Math.pow(1.5, boost.chain);
      boom(p.x, p.y, color, bust ? 0.85 : 1);
      Fx.burst(p.x, p.y, { color: [color, "#ffffff", "#ffe08a"], count: 20, speed: 640, life: .6, grav: 800, size: 4 });
      Fx.shake(bust ? 11 : 16, 0.42);
      Overlay.vignette(color, 0.6, 420);
      /* the frame is hit ONCE for a burst of blasts: a chain of dominoes
         flashing white on every link would be a strobe */
      if (tAnim - boomT > 0.6) {
        boomT = tAnim;
        Fx.flash("#ffffff", 0.22, 3.4);
        Fx.freeze(0.07);
        if (bust) Pop.show("bonus", { word: "Peg busted!", at: deckSpot(p.x), hold: 500 });
        else Pop.show("alert", { word: "Boom!", at: deckSpot(p.x), hold: 400 });
      }
    }

    /* --- the blast, drawn ------------------------------------------------------
       An explosion is the loudest thing on the board, and it is built to
       read as one at a glance, in layers that each say one thing: a white
       flash and its rays (it WENT OFF), a fireball that swells and fades in
       the colour of what blew (WHAT it was), a shockwave racing out past the
       blast's reach (how FAR it throws), sparks streaking away under gravity,
       smoke rolling up after them, a scorch left on the velvet — and every
       peg near it is thrown back and springs home (the board FELT it).
       The fire is two pre-rendered glows added to the board's light: no
       shadowBlur, no gradient built in the frame. */
    var BOOM_S = 1.1;
    function glowSprite(color) {
      var id = color + "|" + view.dpr;
      if (glows[id]) return glows[id];
      var S = 128, c = makeCanvas(S, S), g = c.getContext("2d");
      var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      grd.addColorStop(0, "rgba(255,255,255,0.95)");
      grd.addColorStop(0.22, rgba(color, 0.85));
      grd.addColorStop(0.6, rgba(color, 0.28));
      grd.addColorStop(1, rgba(color, 0));
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      glows[id] = c;
      return c;
    }
    function boom(x, y, color, k) {
      if (booms.length >= 10) booms.shift();
      var o = { x: x, y: y, c: color, k: k || 1, t: 0, sparks: [], smoke: [], rot: Rand.range(0, Math.PI) };
      var i, a, s, reach = BLAST_REACH * 1.5 * o.k;
      for (i = 0; i < 16; i++) {
        a = Rand.range(0, Math.PI * 2); s = Rand.range(420, 980) * o.k;
        o.sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, life: Rand.range(0.35, 0.8),
                        c: i % 3 ? color : "#ffffff" });
      }
      for (i = 0; i < 7; i++) {
        a = Rand.range(0, Math.PI * 2); s = Rand.range(20, 90);
        o.smoke.push({ x: x + Math.cos(a) * 18, y: y + Math.sin(a) * 18, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70,
                       r: Rand.range(16, 30), life: Rand.range(0.6, 1.1) });
      }
      booms.push(o);
      for (i = 0; i < pegs.length; i++) {
        var p = pegs[i], dx = p.x - x, dy = p.y - y, d = Math.sqrt(dx * dx + dy * dy);
        if (p.dead || d < 1 || d > reach) continue;
        var f = (1 - d / reach) * 18 * o.k, now = pegKick(p);
        p.k0x = now.x + dx / d * f; p.k0y = now.y + dy / d * f; p.kt = 0;
      }
    }
    /* Where a peg thrown by a blast is DRAWN, off its place: a spring that
       rings down in under a second. The peg a ball collides with never moves. */
    var KICK = { x: 0, y: 0 };
    function pegKick(p) {
      if (!p.k0x && !p.k0y) { KICK.x = 0; KICK.y = 0; return KICK; }
      var w = Math.exp(-6 * p.kt) * Math.cos(20 * p.kt);
      KICK.x = p.k0x * w; KICK.y = p.k0y * w;
      return KICK;
    }
    function updateBooms(dt) {
      for (var i = booms.length - 1; i >= 0; i--) {
        var o = booms[i], j, s;
        o.t += dt;
        if (o.t > BOOM_S) { booms.splice(i, 1); continue; }
        for (j = 0; j < o.sparks.length; j++) {
          s = o.sparks[j]; if (s.life <= 0) continue;
          s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 1500 * dt; s.vx *= 0.985;
        }
        for (j = 0; j < o.smoke.length; j++) {
          s = o.smoke[j]; if (s.life <= 0) continue;
          s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += 34 * dt; s.vx *= 0.96; s.vy *= 0.97;
        }
      }
    }
    function drawBooms() {
      for (var i = 0; i < booms.length; i++) drawBoom(booms[i]);
    }
    function drawBoom(o) {
      var t = o.t, Rr = BLAST_REACH * o.k, j, s, e, a, f;
      // the scorch it leaves
      f = clamp(1 - t / BOOM_S, 0, 1);
      ctx.fillStyle = "rgba(8,2,6," + (0.4 * f).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(o.x, o.y, Rr * 0.5, 0, Math.PI * 2); ctx.fill();
      // smoke, under the fire
      for (j = 0; j < o.smoke.length; j++) {
        s = o.smoke[j]; if (s.life <= 0 || t < 0.08) continue;
        ctx.fillStyle = "rgba(92,70,80," + (0.42 * Math.min(1, s.life / 0.5)).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // the fireball, in the colour of what blew
      if (t < 0.7) {
        e = 1 - Math.pow(1 - t / 0.7, 3);
        s = Rr * (0.5 + 1.5 * e) * 2;
        ctx.globalAlpha = 1 - t / 0.7;
        ctx.drawImage(glowSprite(o.c), o.x - s / 2, o.y - s / 2, s, s);
      }
      // its white heart, and the rays of the flash
      if (t < 0.24) {
        e = t / 0.24; s = Rr * (0.7 + 0.9 * e) * 2;
        ctx.globalAlpha = 1 - e;
        ctx.drawImage(glowSprite("#ffffff"), o.x - s / 2, o.y - s / 2, s, s);
        ctx.strokeStyle = "#ffffff"; ctx.lineCap = "round"; ctx.lineWidth = 6 * (1 - e) + 1;
        ctx.beginPath();
        for (j = 0; j < 8; j++) {
          a = o.rot + j * Math.PI / 4;
          var r1 = Rr * (0.25 + 0.5 * e), r2 = Rr * (0.9 + 1.1 * e) * (j % 2 ? 0.7 : 1);
          ctx.moveTo(o.x + Math.cos(a) * r1, o.y + Math.sin(a) * r1);
          ctx.lineTo(o.x + Math.cos(a) * r2, o.y + Math.sin(a) * r2);
        }
        ctx.stroke();
      }
      ctx.restore();
      // the shockwave: a thick ring that thins as it runs out, and a white one inside it
      if (t < 0.5) {
        f = t / 0.5; e = 1 - (1 - f) * (1 - f);
        ctx.strokeStyle = rgba(o.c, 0.9 * (1 - f)); ctx.lineWidth = 18 * (1 - f) + 1;
        ctx.beginPath(); ctx.arc(o.x, o.y, Rr * (0.3 + 1.7 * e), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rgba("#ffffff", 0.8 * (1 - f)); ctx.lineWidth = 5 * (1 - f) + 1;
        ctx.beginPath(); ctx.arc(o.x, o.y, Rr * (0.2 + 1.25 * e), 0, Math.PI * 2); ctx.stroke();
      }
      // and the echo of it: a thin ring that leaves late and runs further
      if (t > 0.12 && t < 0.85) {
        f = (t - 0.12) / 0.73; e = 1 - (1 - f) * (1 - f);
        ctx.strokeStyle = rgba(o.c, 0.5 * (1 - f)); ctx.lineWidth = 4 * (1 - f) + 1;
        ctx.beginPath(); ctx.arc(o.x, o.y, Rr * (0.4 + 2.3 * e), 0, Math.PI * 2); ctx.stroke();
      }
      // sparks, as streaks along their own speed
      ctx.lineCap = "round"; ctx.lineWidth = 3;
      for (j = 0; j < o.sparks.length; j++) {
        s = o.sparks[j]; if (s.life <= 0) continue;
        ctx.strokeStyle = rgba(s.c, Math.min(1, s.life / 0.25));
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035); ctx.stroke();
      }
      ctx.lineCap = "butt";
    }

    /* --- a jammed ball ---------------------------------------------------------
       It busts what it leans on: every peg it touches, or the bar it rests
       on, each one gone for the game in a blast that pays JAM_PAY classic
       pegs and throws the ball clear. A ball lying on other balls has
       nothing to bust: it is kicked, and the ball under it busts its peg. */
    function unjam(b) {
      var got = false, r0 = Math.floor((b.y - ROW0_Y) / PITCH_Y), r, c, p, dx, dy, rr, i;
      for (r = Math.max(0, r0 - 1); r <= Math.min(rows.length - 1, r0 + 2); r++) {
        for (c = 0; c < rows[r].length; c++) {
          p = rows[r][c];
          if (p.dead || p.ghost || (boost.ghost && p.type === "classic")) continue;
          dx = b.x - p.x; dy = b.y - p.y; rr = b.r + p.r + 5;
          if (dx * dx + dy * dy < rr * rr) { bust(p); got = true; }
        }
      }
      for (i = bars.length - 1; i >= 0; i--) {
        if (barDist(bars[i], b.x, b.y) < b.r + BAR_R + 5) { bustBar(i); got = true; }
      }
      b.touch = {};
      if (!got) { b.vx = Rand.range(-220, 220); b.vy = -280; }
    }
    function bustPay(x, y) {
      var pts = Math.round(JAM_PAY * P.pegValue * mult());
      busted++;
      addScore(pts);
      Pop.text(x, y - 18, "+" + fmtNum(pts), { color: "#ffd166", size: 30, life: 0.8, tier: 3 });
      Sound.clip("boom", 0.6, 1.25);
      Notify.learn("jam");
    }
    function bust(p) {
      p.dead = true;
      dropBars(p);
      recount();
      bustPay(p.x, p.y);
      explode(p, "#ffd166", true);
    }
    function bustBar(i) {
      var s = bars.splice(i, 1)[0], at = { x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 };
      bustPay(at.x, at.y);
      explode(at, "#ffd166", true);
    }

    /* --- the bars of a barrier ---------------------------------------------------
       A bar joins two pegs. A ball bounces off it like off a peg, dully, and
       it pays nothing; it falls with either of its pegs. */
    function barDist(s, x, y) {
      var ex = s.x2 - s.x1, ey = s.y2 - s.y1;
      var t = clamp(((x - s.x1) * ex + (y - s.y1) * ey) / (ex * ex + ey * ey), 0, 1);
      var dx = x - (s.x1 + ex * t), dy = y - (s.y1 + ey * t);
      return Math.sqrt(dx * dx + dy * dy);
    }
    function collideBars(b) {
      for (var i = 0; i < bars.length; i++) {
        var s = bars[i];
        if (s.hide) continue;
        var ex = s.x2 - s.x1, ey = s.y2 - s.y1;
        var t = clamp(((b.x - s.x1) * ex + (b.y - s.y1) * ey) / (ex * ex + ey * ey), 0, 1);
        var dx = b.x - (s.x1 + ex * t), dy = b.y - (s.y1 + ey * t), rr = b.r + BAR_R, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        var d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
        b.x += nx * (rr - d); b.y += ny * (rr - d);
        if (dot < 0) { b.vx -= 1.3 * dot * nx; b.vy -= 1.3 * dot * ny; if (dot < -120) s.flash = 1; }
      }
    }
    function dropBars(p) {
      for (var i = bars.length - 1; i >= 0; i--) if (bars[i].a === p || bars[i].b === p) bars.splice(i, 1);
    }
    function barOn(p) {
      for (var i = 0; i < bars.length; i++) if (bars[i].a === p || bars[i].b === p) return true;
      return false;
    }
    /* The peg under p, half a pitch to one side: its neighbour down the diagonal. */
    function pegBelow(p, dir) {
      var row = rows[p.row + 1];
      if (!row) return null;
      for (var c = 0; c < row.length; c++) if (Math.abs(row[c].x - (p.x + dir * PITCH_X / 2)) < 2) return row[c];
      return null;
    }
    /* n bars in a line from p, down and to dir. Refused (nothing built)
       where it would lean on a missing peg, cross another barrier, or end
       against a wall — a bar that funnels balls into a corner is a jam. */
    function barChain(p, dir, n) {
      var list = [p], q = p, i;
      for (i = 0; i < n; i++) { q = pegBelow(q, dir); if (!q) return []; list.push(q); }
      if (q.x < BL + 90 || q.x > BR - 90) return [];
      for (i = 0; i < list.length; i++) if (list[i].dead || (i > 0 && barOn(list[i]))) return [];
      var out = [];
      for (i = 0; i < n; i++) {
        var s = { a: list[i], b: list[i + 1], x1: list[i].x, y1: list[i].y, x2: list[i + 1].x, y2: list[i + 1].y,
                  hide: true, flash: 0 };
        bars.push(s); out.push(s);
      }
      return out;
    }
    function buildBarrier() {
      var dir = draw() < 0.5 ? -1 : 1, tries = 24, out = [];
      while (tries-- > 0 && !out.length) {
        var r = 2 + Math.floor(draw() * Math.max(1, rows.length - 7));
        var p = rows[r][Math.floor(draw() * rows[r].length)];
        if (!barOn(p)) out = barChain(p, dir, 3);
      }
      return out;
    }
    /* The roof: two bars each side of the peg over the jackpot, in the lowest
       row that leaves two rows under it. */
    function buildRoof() {
      var mid = BL + BW / 2, apex = null, r, c;
      for (r = rows.length - 3; r >= 2 && !apex; r--) {
        for (c = 0; c < rows[r].length; c++) {
          if (Math.abs(rows[r][c].x - mid) < 2 && !rows[r][c].dead && !barOn(rows[r][c])) apex = rows[r][c];
        }
      }
      return apex ? barChain(apex, -1, 2).concat(barChain(apex, 1, 2)) : [];
    }

    /* --- the jinxes, striking --------------------------------------------------- */
    /* THE PLAN OF A LEVEL: which jinx strikes before which wave. Level 1 and
       the playable have none. A level has more of them as the climb goes
       (one at level 2, four from level 8), its OWN first — last when it
       needs a board to work on — and the rest drawn from the levels behind
       it. The endless run has no plan: it adds one from all of them to every
       wave (endlessStrikes). Seeded like the pile:
       a level is the same puzzle every time it is opened. */
    var LATE = { tarnish: true, blackout: true, hush: true, plague: true };
    function buildPlan() {
      plan = {};
      if (endlessOn) return;       // the endless run draws its jinxes wave by wave (endlessStrikes)
      var n = CONFIG.level | 0, climb = !!(CONFIG.web && CONFIG.web.levels), pool = [], fresh = null, i, k;
      if (n ? n < 2 : !climb) return;
      for (i = 0; i < JINX_KEYS.length; i++) {
        k = JINX_KEYS[i];
        if (n && JINX[k].lv === n) fresh = k;
        else if (!n || JINX[k].lv < n) pool.push(k);
      }
      shuffle(pool);
      var count = n ? clamp(1 + Math.floor((n - 2) / 2), 1, 4) : 4;
      var list = pool.slice(0, fresh ? count - 1 : count);
      plan.spare = pool.slice(list.length);
      if (fresh) { if (LATE[fresh]) list.push(fresh); else list.unshift(fresh); }
      // a plague needs a jinx peg on the board before it
      var pl = list.indexOf("plague"), ok = false;
      for (i = 0; i < pl; i++) if (JINX_PEGS[list[i]]) ok = true;
      if (pl > 0 && !ok) {
        var pegKeys = [];
        for (k in JINX_PEGS) if (list.indexOf(k) < 0) pegKeys.push(k);
        // never in the place of the level's own jinx
        for (i = 0; i < pl; i++) if (list[i] !== fresh) { list[i] = pegKeys[Math.floor(draw() * pegKeys.length)]; break; }
      }
      var at = JINX_WAVES[list.length];
      for (i = 0; i < list.length; i++) plan[at[i]] = list[i];
    }
    function specialPegs() {
      var out = [];
      for (var i = 0; i < pegs.length; i++) {
        var p = pegs[i];
        if (!p.dead && p.type !== "classic" && !TYPES[p.type].bad) out.push(p);
      }
      return out;
    }
    function badPegs() {
      var out = [];
      for (var i = 0; i < pegs.length; i++) if (!pegs[i].dead && TYPES[pegs[i].type].bad) out.push(pegs[i]);
      return out;
    }
    /* The slots of the hand a card could be played from right now. */
    function liveSlots() {
      var out = [];
      for (var i = 0; i < 5; i++) {
        var s = hand[i];
        if (!s.key || s.used) continue;
        if (s.key === "lastCall" && !endlessOn && wave + 1 !== P.waves) continue;
        if (CARDS[s.key].kind === "meta" && !lastPlayed) continue;
        out.push(i);
      }
      return out;
    }
    function jinxOk(key) {
      switch (key) {
        case "tarnish":    return specialPegs().length >= 4;
        case "blackout":   return specialPegs().length >= 3;
        case "plague":     return badPegs().length > 0;
        case "hush":       return charmOrder.length > 0;
        case "lock":
        case "burn":
        case "blind":      return liveSlots().length >= 2;
        case "pickpocket": return score > 0;
        case "roof":       return !struckOnce("roof");
      }
      return true;
    }
    function struckOnce(key) {
      for (var i = 0; i < struck.length; i++) if (struck[i].key === key) return true;
      return false;
    }
    function spareJinx() {
      var sp = plan.spare || [];
      for (var i = 0; i < sp.length; i++) if (jinxOk(sp[i])) return sp.splice(i, 1)[0];
      return null;
    }
    /* THE JINXES OF THE ENDLESS RUN grow by one a wave: none before wave 1,
       then one more drawn from all twenty-nine at every wave, never one that
       is already in the set while others remain, and nothing more once the
       set is whole. What is in the set is in force on every wave after it:
       a jinx that stays (peg, bar, patch) struck the wave it joined and is on
       the board for good, and the others (a wave, a turn, a moment) strike
       AGAIN each wave, the new one first. A jinx the board cannot take right
       now (jinxOk: Tarnish with nothing to tarnish) is not drawn that wave,
       and a repeat is asked jinxOk again when its own turn comes, not when
       it was queued, since the strikes before it change the board (Burn and
       Padlock both need a card to take). */
    function endlessStrikes() {
      var out = [], cand = [], i, k;
      for (i = 0; i < JINX_KEYS.length; i++) if (jinxSet.indexOf(JINX_KEYS[i]) < 0) cand.push(JINX_KEYS[i]);
      if (cand.length) {
        for (i = cand.length - 1; i >= 0; i--) if (!jinxOk(cand[i])) cand.splice(i, 1);
        if (cand.length) {
          k = cand[Math.floor(draw() * cand.length)];
          jinxSet.push(k);
          out.push({ key: k, again: false });
        }
      }
      for (i = 0; i < jinxSet.length; i++) {
        if (out.length && jinxSet[i] === out[0].key) continue;
        if (JINX[jinxSet[i]].span !== "game") out.push({ key: jinxSet[i], again: true });
      }
      return out;
    }
    /* Strike the next one of the queue that the board can take; false when
       there is none left. */
    function strikeNext() {
      while (jinxQ.length) {
        var c = jinxQ.shift();
        if (c.again && !jinxOk(c.key)) continue;
        strikeJinx(c.key, c.again);
        setState("jinx");
        return true;
      }
      return false;
    }
    /* The pegs a peg jinx turns: classic ones first, a special only when the
       board has no brass left to give. They keep their old face until the
       orb lands (pegLands). A vortex is kept off the walls and the last
       rows, where it would have nothing to steal. */
    function jinxPegs(key) {
      var spec = JINX_PEGS[key], n = spec.n || Math.max(1, Math.round(BOARD_N * spec.pct / 100));
      var pool = shuffle(classicPegs(true)), out = [], i, p;
      if (pool.length < n) pool = pool.concat(shuffle(specialPegs()));
      for (i = 0; i < pool.length && out.length < n; i++) {
        p = pool[i];
        if (barOn(p)) continue;
        if (key === "vortex" && (p.row > rows.length - 4 || p.x < BL + 100 || p.x > BR - 100)) continue;
        setType(p, key); p.hide = true; p.flash = 0;
        out.push(p);
      }
      recount();
      return out;
    }
    /* The tokens share the strip with the charms: a level shows four of them
       at most, at full size, and the endless run's set can hold up to
       twenty-nine, so past what a share of the board's width (JINX_STRIP)
       takes they draw smaller and closer, down to 40% — and past that (some
       sixteen tokens) they keep that size and OVERLAP, so the strip never
       grows over its share and pushes the charms off the board. */
    var JINX_STRIP = 0.45;
    function jinxK() {
      var n = struck ? struck.length : 0;
      return n ? clamp(BW * JINX_STRIP / (n * (JCHIP + CHIP_GAP)), 0.4, 1) : 1;
    }
    function jinxChipX(i) {
      var k = jinxK(), n = struck ? struck.length : 0, step = (JCHIP + CHIP_GAP) * k;
      if (n > 1) step = Math.min(step, (BW * JINX_STRIP - JCHIP * k) / (n - 1));
      return BL + 10 + JCHIP * k / 2 + i * step;
    }
    function jinxAt(p) {
      if (!struck || Math.abs(p.y - CHARM_Y) > JCHIP / 2 + 8) return null;
      for (var i = 0; i < struck.length; i++) {
        if (!struck[i].wait && Math.abs(p.x - jinxChipX(i)) <= JCHIP * jinxK() / 2 + 4) return struck[i].key;
      }
      return null;
    }
    /* Is this jinx doing something RIGHT NOW? One that stays (a peg, a bar)
       or lasts the wave is in force until the wave ends it, one that lasts a
       turn until the card is played, and one that has simply happened (a
       theft, a burnt card) for the moment it takes to be seen. */
    function inForce(st) {
      var span = JINX[st.key].span;
      if (!st.live || st.wait) return false;
      if (span === "now") return st.t < OMEN_IN + OMEN_HOLD + OMEN_FLY + 2;
      if (span === "turn") return state === "jinx" || state === "choose";
      return true;
    }
    /* The jinx an exit is under, for the badge it wears (drawGate). */
    function gateJinx(g, i) {
      return jinx.lid && g.jackpot ? "lid" : jinx.penalty === i + 1 ? "penalty" : jinx.house ? "house" : null;
    }
    /* A JINX STRIKES, and it is SEEN doing it. Its emblem slams onto the
       middle of the darkened board (the omen), its orbs leave the emblem for
       what they change — pegs, exits, the chute, the hand, the Mult — and
       the emblem then flies down to the strip under the board, where it
       stays as a token to be read (a tap opens its page). The notice names
       it; the choice of the card waits for the last orb.
       And it STAYS seen for as long as it holds: a jinx peg breathes in a
       halo of its colour, a bar wears hazard stripes, an exit its badge, the
       Mult pill a red ring, a ball its fuse, the token glows on the strip,
       and the board's frame beats in the colour of a jinx that lasts the
       wave (drawAura). */
    function strikeJinx(key, again) {
      var J = JINX[key], c = J.color, m0 = mult(), g0 = [], i, k, list, p, s, live;
      for (i = 0; i < 5; i++) g0.push(gateValue(gates[i]));
      /* it arrives as an OMEN (drawOmen): the emblem lands in the middle of
         the board, and everything the jinx changes leaves FROM it, once it
         has landed — so the eye is on the board when the board changes */
      castFrom = { x: BL + BW / 2, y: BOARD_TOP + (GATE_TOP - BOARD_TOP) * 0.4 };
      var st, at;
      if (again) {
        /* the endless run strikes a jinx of the set again: its token is on
           the strip already, the omen is quick (OMEN_AGAIN times faster) and
           it is not announced a second time */
        for (at = 0; at < struck.length; at++) if (struck[at].key === key) break;
        st = struck[at]; st.live = true; st.t = 0;
      } else {
        st = { key: key, pop: 0, wait: true, live: true, t: 0 };
        if (omen) omen.st.wait = false;
        struck.push(st);
        at = struck.length - 1;
      }
      jinxHold = again ? 0.25 : 0.9;
      omen = { key: key, st: st, t: 0, x: castFrom.x, y: castFrom.y, tx: jinxChipX(at), ty: CHARM_Y, sp: again ? OMEN_AGAIN : 1 };
      var n0 = orbs.length;
      if (again) Sound.clip("bad", 0.3, 0.8);
      else {
        // the page's own sentence, without its full stop: a notice ends on none
        Notify.say(J.name, { sub: Lang.t(J.text).replace(/\.$/, ""), kind: "warn", guide: "jinx-" + key, hold: 4200 });
        Sound.clip("bad", 0.5, 0.7);
        ScreenFx.play("danger");
      }
      var mid = { x: BL + BW / 2, y: (ROW0_Y + rows[rows.length - 1][0].y) / 2 };
      if (JINX_PEGS[key]) {
        list = jinxPegs(key);
        for (k = 0; k < list.length; k++) orb(list[k].x, list[k].y, c, 0.1 + k * 0.05, jinxLands(list[k], c, k), 1.3);
      } else switch (key) {
        case "short": case "fuse": case "curse":
          if (key === "curse") jinx.curse = CURSED; else jinx[key] = 1;
          for (k = 0; k < 3; k++) orb(tapX, BOARD_TOP + 8, c, 0.1 + k * 0.07, chuteLands(tapX, c, null), 0.9);
          break;
        case "barrier": case "roof":
          list = key === "roof" ? buildRoof() : buildBarrier();
          for (k = 0; k < list.length; k++) orb((list[k].x1 + list[k].x2) / 2, (list[k].y1 + list[k].y2) / 2, c, 0.1 + k * 0.08, barLands(list[k], c, k));
          break;
        case "lid": case "penalty": case "house":
          if (key === "penalty") {
            list = [];
            for (k = 1; k < 4; k += 2) if (g0[k] > 0) list.push(k);
            if (!list.length) list = [1];
            jinx.penalty = list[Math.floor(draw() * list.length)] + 1;
          } else jinx[key] = 1;
          for (k = 0; k < 5; k++) {
            if (gateValue(gates[k]) === g0[k]) continue;
            gates[k].held = g0[k];
            orb(gates[k].cx, GATE_TOP + GATE_H / 2, c, 0.1 + k * 0.05, gateLands(gates[k], c, k));
          }
          break;
        case "wind": case "razor":
          if (key === "wind") jinx.wind = draw() < 0.5 ? -1 : 1; else jinx.razor = 1;
          orb(mid.x, mid.y, c, 0.1, function () {
            ripple(mid.x, mid.y, function () { return true; });
            Fx.ring(mid.x, mid.y, { from: 30, to: BW * 0.75, color: c, width: 10, life: .6 });
            Sound.clip("zap", 0.45, 0.7);
          }, 1.6);
          break;
        case "tax": case "ceiling":
          if (key === "tax") { waveX *= 0.5; jinx.tax = 1; } else jinx.ceiling = 1;
          break;
        case "blackout": case "phantom": case "tarnish": case "sinkhole":
          if (key === "sinkhole") {
            // one patch: a peg well inside the board and the ring of pegs round it
            var cr = 2 + Math.floor(draw() * Math.max(1, rows.length - 5)), crow = rows[cr];
            p = crow[2 + Math.floor(draw() * (crow.length - 4))];
            list = [p];
            var nb = neighbours(p, PITCH_X * 1.2);
            for (k = 0; k < nb.length; k++) if (nb[k].p.row > 0) list.push(nb[k].p);
          } else {
            var from = key === "phantom" ? classicPegs(false) : specialPegs();
            var share = key === "blackout" ? 0.4 : key === "phantom" ? 0.3 : 0.25;
            list = shuffle(from).slice(0, Math.max(key === "blackout" ? 3 : 2, Math.round(from.length * share)));
          }
          for (k = 0; k < list.length; k++) orb(list[k].x, list[k].y, c, 0.1 + k * 0.03, fateLands(list[k], key, c, k), 0.8);
          break;
        case "blind":
          jinx.blind = 1;
          orb(view.w / 2, DECK_Y + CARD_H / 2, c, 0.1, function () {
            for (var h = 0; h < 5; h++) { hand[h].back = true; hand[h].pop = 1; }
            Fx.ring(view.w / 2, DECK_Y + CARD_H / 2, { from: 30, to: 330, color: c, width: 8, life: .5 });
            Sound.clip("card", 0.5, 0.7);
          }, 1.5);
          break;
        case "lock": case "burn":
          live = liveSlots();
          i = live[Math.floor(draw() * live.length)];
          s = hand[i];
          if (key === "lock") jinx.lock = i + 1;
          orb(cardX(i) + CARD_W / 2, DECK_Y + CARD_H / 2, c, 0.1, slotLands(s, i, key, c), 1.3);
          break;
        case "pickpocket":
          var take = Math.round(score * THEFT);
          orb(view.w / 2, Layout.top - 60, c, 0.1, function () {
            score = Math.max(0, score - take);
            HUD.setScore(score); HUD.punch(c);
            Pop.text(view.w / 2, BOARD_TOP + 70, "-" + fmtNum(take), { color: c, size: 30, life: 0.9, tier: 3 });
            Sound.clip("bad", 0.5, 1);
          }, 1.4);
          break;
        case "hush":
          jinx.hush = 1;
          charmKeep = charm; charm = {};
          for (k = 0; k < charmOrder.length; k++) orb(chipX(k), CHARM_Y, c, 0.1 + k * 0.05, null, 0.8);
          break;
        case "plague":
          list = badPegs();
          for (k = 0; k < list.length; k++) {
            var around = neighbours(list[k], PITCH_X * 1.3);
            for (i = 0; i < around.length; i++) {
              p = around[i].p;
              if (p.type !== "classic" || p.row === 0 || barOn(p)) continue;
              setType(p, list[k].type); p.hide = true; p.flash = 0;
              orb(p.x, p.y, c, 0.1 + k * 0.04, jinxLands(p, TYPES[p.type].color, k), 0.8);
              break;
            }
          }
          recount();
          break;
      }
      // the Mult moved (Tax, Ceiling, Hush): its orb carries the news up to the pill
      if (Math.abs(mult() - m0) > 1e-6) multOrb(c, m0);
      // nothing leaves before the emblem has landed
      for (i = n0; i < orbs.length; i++) {
        orbs[i].t -= OMEN_IN + 0.3;
        if (again) { orbs[i].t /= OMEN_AGAIN; orbs[i].dur /= OMEN_AGAIN; }
      }
    }
    /* A jinx peg lands: louder than a card's peg, a double ring in its colour. */
    function jinxLands(p, c, n) {
      var land = pegLands(p, c, n);
      return function () {
        land();
        Fx.ring(p.x, p.y, { from: 10, to: 84, color: c, width: 6, life: .5 });
        Fx.burst(p.x, p.y, { color: [c, "#1a0610"], count: 8, speed: 260, life: .5, grav: 300, size: 5 });
      };
    }
    function updateOmen(dt) {
      for (var i = 0; i < struck.length; i++) struck[i].t += dt;
      if (!omen) return;
      var t0 = omen.t, c = JINX[omen.key].color;
      omen.t += dt * omen.sp;
      if (t0 < OMEN_IN && omen.t >= OMEN_IN) {          // it lands
        Fx.shake(12, 0.32);
        Fx.ring(omen.x, omen.y, { from: OMEN_R, to: 380, color: c, width: 14, life: .55 });
        Fx.ring(omen.x, omen.y, { from: OMEN_R * 0.6, to: 240, color: "#ffffff", width: 5, life: .4 });
        Fx.burst(omen.x, omen.y, { color: [c, "#ffffff", "#2a0612"], count: 26, speed: 520, life: .6, grav: 300, size: 5 });
        Sound.clip("boom", 0.4, 0.6);
      }
      if (omen.t >= OMEN_IN + OMEN_HOLD + OMEN_FLY) {    // and its token is on the strip
        omen.st.wait = false; omen.st.pop = 1;
        Fx.ring(omen.tx, omen.ty, { from: 10, to: 70, color: c, width: 5, life: .4 });
        Fx.burst(omen.tx, omen.ty, { color: [c, "#ffffff"], count: 10, speed: 200, life: .45, grav: 0, size: 4 });
        Sound.clip("zap", 0.3, 0.8);
        omen = null;
      }
    }
    /* The emblem: a dark disc in a thick rim of the jinx's colour, its
       pictogram at full size, on a glow and a wheel of rays that turns. */
    function drawOmen() {
      if (!omen) return;
      var J = JINX[omen.key], c = J.color, t = omen.t, T1 = OMEN_IN, T2 = T1 + OMEN_HOLD;
      var f, e, x = omen.x, y = omen.y, k = 1, veil = 1, a = 1, i, ang;
      if (t < T1) { f = t / T1; k = 2.8 - 1.8 * f * f; a = f; veil = f; }
      else if (t < T2) { f = t - T1; k = 1 + 0.16 * Math.exp(-8 * f) * Math.cos(24 * f) + 0.025 * Math.sin(f * 7); }
      else {
        f = Math.min(1, (t - T2) / OMEN_FLY); e = f * f * (3 - 2 * f);
        x += (omen.tx - x) * e; y += (omen.ty - y) * e;
        k = 1 + (JCHIP * jinxK() / 2 / OMEN_R - 1) * e; veil = 1 - f;
      }
      var Rr = OMEN_R * k;
      // the board darkens under it
      ctx.fillStyle = "rgba(10,2,8," + (0.55 * veil).toFixed(3) + ")";
      roundRect(ctx, BL - 6, BOARD_TOP - 8, BW + 12, GATE_BOTTOM - BOARD_TOP + 16, 22); ctx.fill();
      ctx.save();
      ctx.globalAlpha = a;
      // the glow, then the rays
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a * 0.75 * (0.4 + 0.6 * veil);
      ctx.drawImage(glowSprite(c), x - Rr * 2.5, y - Rr * 2.5, Rr * 5, Rr * 5);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = a * veil;
      ctx.fillStyle = rgba(c, 0.3);
      ctx.beginPath();
      for (i = 0; i < 10; i++) {
        ang = t * 1.4 + i * Math.PI / 5;
        ctx.moveTo(x + Math.cos(ang - 0.1) * Rr * 1.02, y + Math.sin(ang - 0.1) * Rr * 1.02);
        ctx.lineTo(x + Math.cos(ang) * Rr * (i % 2 ? 1.75 : 2.15), y + Math.sin(ang) * Rr * (i % 2 ? 1.75 : 2.15));
        ctx.lineTo(x + Math.cos(ang + 0.1) * Rr * 1.02, y + Math.sin(ang + 0.1) * Rr * 1.02);
      }
      ctx.fill();
      // the disc
      ctx.globalAlpha = a;
      ctx.fillStyle = "#1a0610";
      ctx.beginPath(); ctx.arc(x, y, Rr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(2.5, 10 * k);
      ctx.beginPath(); ctx.arc(x, y, Rr - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = Math.max(1, 2.5 * k);
      ctx.beginPath(); ctx.arc(x, y, Rr * 0.8, 0, Math.PI * 2); ctx.stroke();
      jinxGlyph(omen.key, x, y, Rr * 1.15, c);
      ctx.restore();
    }
    /* A jinx that lasts a wave or a turn may put nothing of its own on the
       board (a Tax, a Short fuse): while one is in force the board's own
       frame beats in its colour, so the wave reads as a jinxed one. */
    function drawAura() {
      var c = null, t = tAnim || 0;
      for (var i = struck.length - 1; i >= 0; i--) {
        if (JINX[struck[i].key].span !== "game" && JINX[struck[i].key].span !== "now" && inForce(struck[i])) { c = JINX[struck[i].key].color; break; }
      }
      if (!c) return;
      var a = 0.5 + 0.35 * Math.sin(t * 5);
      roundRect(ctx, BL - 6, BOARD_TOP - 8, BW + 12, GATE_BOTTOM - BOARD_TOP + 16, 22);
      ctx.strokeStyle = rgba(c, a * 0.3); ctx.lineWidth = 14; ctx.stroke();
      ctx.strokeStyle = rgba(c, a); ctx.lineWidth = 4; ctx.stroke();
    }
    function barLands(s, c, n) {
      return function () {
        s.hide = false; s.flash = 1;
        Fx.burst((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, { color: [c, "#ffffff"], count: 10, speed: 200, life: .45, grav: 300, size: 3 });
        Sound.clip("split", 0.25, 0.7 + n * 0.05);
      };
    }
    /* What becomes of a peg under Blackout, Phantom pegs, Tarnish or a Sinkhole. */
    function fateLands(p, key, c, n) {
      return function () {
        if (p.dead) return;
        if (key === "blackout") p.off = true;
        else if (key === "phantom") p.ghost = true;
        else if (key === "tarnish") { setType(p, "classic"); recount(); }
        else { p.dead = true; dropBars(p); recount(); }
        p.flash = 1;
        Fx.burst(p.x, p.y, { color: [c, "#ffffff"], count: key === "sinkhole" ? 12 : 6, speed: 200, life: .45, grav: key === "sinkhole" ? 700 : 200, size: 3 });
        if (n % 3 === 0) Sound.clip(key === "sinkhole" ? "shatter" : "split", 0.22, 0.75 + n * 0.02);
      };
    }
    function slotLands(s, i, key, c) {
      return function () {
        var x = cardX(i) + CARD_W / 2, y = DECK_Y + CARD_H / 2;
        if (key === "lock") { s.lock = true; s.pop = 1; Sound.clip("card", 0.5, 0.6); }
        else {
          s.used = true;
          Fx.burst(x, y, { color: [c, "#ffd166", "#2a0612"], count: 26, speed: 300, life: .7, grav: -260, size: 5 });
          Sound.clip("fire", 0.5, 0.9);
        }
        Fx.ring(x, y, { from: 20, to: 120, color: c, width: 6, life: .45 });
      };
    }
    /* The wave is over: what a jinx did to it is undone. */
    function endJinx() {
      for (var i = 0; i < pegs.length; i++) { pegs[i].off = false; pegs[i].ghost = false; }
      if (charmKeep) { charm = charmKeep; charmKeep = null; }
      for (i = 0; i < struck.length; i++) if (JINX[struck[i].key].span !== "game") struck[i].live = false;
      jinx = freshJinx();
    }
    /* A JINX PEG IS HIT. None of them pays. */
    var MINE_REACH = 100;
    function jinxHit(p, b, type) {
      var V = P.pegValue, c = TYPES[type].color, pts;
      switch (type) {
        case "trap":
          if (!b || p.spent) break;
          p.spent = true; b.dead = true;
          Fx.ring(p.x, p.y, { from: 34, to: 6, color: c, width: 5, life: .25 });
          accent("bad", 0.35, 1.3);
          break;
        case "leech":
          pts = -Math.round(LEECH_PAY * V * mult());
          addScore(pts);
          Pop.text(p.x, p.y - p.r - 6, fmtNum(pts), { color: c, size: 22, life: 0.6, tier: 1 });
          accent("bad", 0.2, 1.7);
          break;
        case "vortex":
          if (!b) break;
          // straight down to the exit under it, past every peg on the way
          Fx.ring(b.x, b.y, { from: 40, to: 6, color: c, width: 5, life: .3 });
          b.x = clamp(p.x, BL + b.r, BR - b.r); b.y = GATE_TOP - b.r - 2;
          b.vx = 0; b.vy = 260; b.touch = {}; b.sunk = true;
          Fx.ring(b.x, b.y, { from: 6, to: 40, color: c, width: 4, life: .3 });
          accent("out", 0.4, 0.8);
          break;
        case "tar":
          if (!b) break;
          b.burn = 0; b.frozen = 0; b.charged = 0; b.tar = 0.9;
          b.vx *= 0.12; b.vy *= 0.12;
          break;
        case "mine":
          if (p.spent) break;
          p.spent = true;
          for (var i = 0; i < balls.length; i++) {
            var o = balls[i], dx = o.x - p.x, dy = o.y - p.y;
            if (dx * dx + dy * dy < MINE_REACH * MINE_REACH) o.dead = true;
          }
          if (b) b.dead = true;
          explode(p, c);
          accent("boom", 0.75, 0.8, true);
          break;
        case "drain":
          waveAdd -= 0.2;
          Pop.text(p.x, p.y - p.r - 6, "-0.2", { color: c, size: 22, life: 0.6, tier: 1 });
          accent("bad", 0.2, 1.9);
          break;
      }
    }
    /* A bomb: one blast per wave. Domino sets off the bombs inside its reach,
       one beat later each, and every bomb of the chain adds to the Mult. */
    function blast(p, depth) {
      p.spent = true;
      explode(p, "#ff8a3c");
      if (!charm.domino || depth >= MAX_DEPTH) return;
      var nb = neighbours(p, BLAST_REACH);
      for (var i = 0; i < nb.length; i++) {
        var q = nb[i].p;
        if (q.spent || (q.type !== "bomb" && !(q.type === "mirror" && mirrorOf(q) === "bomb"))) continue;
        q.spent = true;
        (function (q) {
          later(0.12, function () {
            waveAdd += charm.domino;
            q.spent = false;
            strike(q, null, depth + 1);
          });
        })(q);
      }
    }
    /* Thermal shock: fire meeting ice, at that peg — an explosion that pays
       ten pegs, without spending anything. */
    function shock(p, depth) {
      var pts = Math.round(10 * P.pegValue * boost.thermal * mult());
      addScore(pts);
      Pop.text(p.x, p.y - 30, "+" + fmtNum(pts), { color: "#ff6ad5", size: 30, life: 0.7, tier: 3 });
      explode(p, "#ff6ad5");
      Sound.clip("boom", 0.6);
    }
    /* Spark: the three nearest pegs are triggered, a beat later, as if hit. */
    function arc(p, depth) {
      var nb = neighbours(p, PITCH_X * 2.2);
      for (var i = 0; i < 3 && i < nb.length; i++) {
        var q = nb[i].p;
        arcs.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, t: 0.18, s: Rand.range(0, 100) });
        (function (q) { later(0.06, function () { if (!q.dead) strike(q, null, depth + 1); }); })(q);
      }
    }
    /* Prism: the ball becomes two, fanned apart; neither splits again. */
    function split(b) {
      b.split = true;
      if (balls.length >= MAX_BALLS) return;
      var c = {}; for (var k in b) c[k] = b[k];
      c.id = ballId++; c.touch = {}; for (var t in b.touch) c.touch[t] = true;
      c.vx = -b.vx + Rand.range(-80, 80); c.gold = false;
      b.vx += Rand.range(-40, 40);
      balls.push(c);
    }
    /* Portal: back up to the chute at a random point, heats kept. */
    function warp(b) {
      b.warps++;
      Fx.ring(b.x, b.y, { from: 6, to: 46, color: "#6a5cff", width: 4, life: .3 });
      b.x = BL + 40 + Math.random() * (BW - 80); b.y = BOARD_TOP + b.r + 2;
      b.vx = Rand.range(-60, 60); b.vy = 80; b.touch = {};
      Fx.ring(b.x, b.y, { from: 6, to: 46, color: "#6a5cff", width: 4, life: .3 });
    }
    /* Glass: the third hit breaks it for the round. */
    function shatter(p) {
      p.dead = true;
      if (charm.shards) roundAdd += 0.5 * charm.shards;
      Fx.burst(p.x, p.y, { color: ["#d6f6ff", "#ffffff", "#8fe3ff"], count: 18, speed: 340, life: .5, grav: 600, size: 3 });
      Sound.clip("shatter", 0.5, Rand.range(0.95, 1.1));
      recount();
    }

    /* A ball crosses the gate band: the cell under it pays (or takes), at the
       Mult in force, and Interest adds its share of the score on top. */
    function collect(b) {
      var g = gates[clamp(Math.floor((b.x - BL) / BW * 5), 0, 4)];
      for (var i = 0; i < 5; i++) if (b.x >= gates[i].x && b.x < gates[i].x + gates[i].w) g = gates[i];
      var v = gateValue(g), pts = Math.round(v * mult() * (b.gold ? 5 : 1));
      if (charm.interest) pts += Math.floor(score * 0.01 * charm.interest);
      g.flash = 1;
      addScore(pts);
      gateScore += pts;
      var color = v < 0 ? "#c46bff" : g.jackpot ? "#ff4d6d" : "#ffcf5a";
      Pop.text(g.cx, GATE_TOP - 10, (pts < 0 ? "" : "+") + fmtNum(pts), { color: color, size: g.jackpot ? 32 : 24, life: 0.8, tier: g.jackpot ? 3 : 1, vy: -70 });
      Fx.burst(b.x, GATE_TOP + 10, { color: [color, "#ffffff"], count: v < 0 ? 6 : 12, speed: 260, life: .5, grav: 500, size: 3, angle: -Math.PI / 2, spread: 1.2 });
      if (g.jackpot) {
        if (charm.jackpotHunt) roundX *= Math.pow(1.1, charm.jackpotHunt);
        Pop.show("bonus", { word: CONFIG.copy.jackpot, at: deckSpot(g.cx), hold: 500 });
        Sound.clip("gate", 0.6, 1.1);
        Fx.shake(4, 0.2);
      } else if (v < 0) {
        Sound.clip("bad", 0.4, 1);
      } else {
        if (g.val === P.gate.mid) Sound.clip("gate", 0.35);
        else Sound.clip("gate", 0.35, 0.9);
      }
    }
    /* A ball that leaves without a gate — burnt out, or on a spike. Martyr
       pays for it. */
    function lost(b) {
      if (charm.martyr) roundAdd += 0.5 * charm.martyr;
      Fx.burst(b.x, b.y, { color: ["#ff3355", "#ffffff"], count: 14, speed: 260, life: .45, grav: 200, size: 3 });
    }
    function burnOut(b) {
      burnt++;
      if (charm.martyr) roundAdd += 0.5 * charm.martyr;
      Fx.burst(b.x, b.y, { color: ["#ffffff", "#ffcf5a"], count: 10, speed: 200, life: .4, grav: 200, size: 3 });
      Sound.clip("out", 1);
    }

    /* --- sprites -------------------------------------------------------------- */
    /* The pegs and the ball are drawn from constants alone (TYPES, PEG_R,
       BALL_R), so the set only has to be baked again for a new pixel ratio.
       Rebaking it on every reset() threw eighteen canvases at the collector
       per replay, and a phone paid for them as a major GC mid-round, a few
       rounds later. */
    function buildSprites() {
      var sig = String(view.dpr);
      if (sprites && sig === spriteSig) return;
      spriteSig = sig;
      if (sprites) for (var o in sprites) freeCanvas(sprites[o]);
      if (glows) for (var gk in glows) freeCanvas(glows[gk]);
      glows = {};                     // the blasts' fire (glowSprite), baked on demand
      sprites = {};
      for (var k in TYPES) sprites[k] = pegSprite(k);
      sprites.spent = pegSprite("bomb", true);
      sprites.off = pegSprite("classic", true);       // a special put out by a Blackout
      sprites.trapShut = pegSprite("trap", true);     // a trap that has had its ball
      sprites.mineOut = pegSprite("mine", true);      // a mine that has blown
      sprites.ball = ballSprite();
    }
    function pegSprite(type, spent, zoom) {
      var T = TYPES[type], r = T.r || PEG_R, pad = 10, S = (r + pad) * 2;
      var c = makeCanvas(S * (zoom || 1), S * (zoom || 1)), g = c.getContext("2d"), cx = S / 2, cy = S / 2, i, a;
      if (zoom) g.scale(zoom, zoom);
      var color = spent ? "#6a6a78" : T.color;
      // glow halo for a special peg (pre-rendered: shadowBlur is fine here)
      if (type !== "classic" && !spent) {
        g.save(); g.shadowColor = color; g.shadowBlur = 12; g.fillStyle = rgba(color, 0.35);
        g.beginPath(); g.arc(cx, cy, r + 3, 0, Math.PI * 2); g.fill(); g.restore();
      }
      // a spike's points, under the body
      if (type === "spike") {
        g.fillStyle = "#ffd0d8";
        for (i = 0; i < 8; i++) {
          a = i / 8 * Math.PI * 2;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7));
          g.lineTo(cx + Math.cos(a + 0.3) * (r - 1), cy + Math.sin(a + 0.3) * (r - 1));
          g.lineTo(cx + Math.cos(a - 0.3) * (r - 1), cy + Math.sin(a - 0.3) * (r - 1));
          g.closePath(); g.fill();
        }
      }
      /* A JINX PEG is a dark body in a rim of its colour — the opposite of a
         special, which is a body of its colour — so the two are told apart
         before the glyph is read. Rust alone keeps a (brown) body: it is a
         classic peg gone bad. */
      if (T.bad && type !== "rust") {
        var dk = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        dk.addColorStop(0, type === "tar" ? "#8a8496" : "#6a5670");
        dk.addColorStop(0.35, type === "tar" ? "#1c1a22" : "#2c1a32");
        dk.addColorStop(1, "#0e0612");
        g.fillStyle = dk;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.lineWidth = 3; g.strokeStyle = color;
        g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = spent ? "#8a8a98" : "#ffffff"; g.fillStyle = g.strokeStyle; g.lineWidth = 2.2; g.lineCap = "round"; g.lineJoin = "round";
        g.beginPath();
        if (type === "trap") {                       // jaws: open teeth, or a shut line
          if (spent) { g.moveTo(cx - 6, cy); g.lineTo(cx + 6, cy); }
          else { g.moveTo(cx - 7, cy - 2); g.lineTo(cx - 3.5, cy + 3); g.lineTo(cx, cy - 2); g.lineTo(cx + 3.5, cy + 3); g.lineTo(cx + 7, cy - 2); }
          g.stroke();
        } else if (type === "leech") {               // a minus
          g.moveTo(cx - 5, cy); g.lineTo(cx + 5, cy); g.stroke();
        } else if (type === "vortex") {              // a spiral, turned by drawPeg
          g.strokeStyle = color; g.lineWidth = 2;
          g.arc(cx, cy, r * 0.62, 0.2, Math.PI * 1.3); g.stroke();
          g.beginPath(); g.strokeStyle = "#ffffff";
          g.arc(cx, cy, r * 0.3, Math.PI, Math.PI * 2.2); g.stroke();
        } else if (type === "tar") {                 // a drop
          g.fillStyle = "#c9c4d6";
          g.moveTo(cx, cy - 6); g.quadraticCurveTo(cx + 5, cy + 1, cx, cy + 5); g.quadraticCurveTo(cx - 5, cy + 1, cx, cy - 6); g.fill();
        } else if (type === "mine") {                // studs, and a lit core
          for (i = 0; i < 6; i++) {
            a = i / 6 * Math.PI * 2 + 0.5;
            g.moveTo(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1)); g.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
          }
          g.strokeStyle = color; g.lineWidth = 3; g.stroke();
          g.fillStyle = spent ? "#5a5462" : "#ffd0c8";
          g.beginPath(); g.arc(cx, cy, 3.4, 0, Math.PI * 2); g.fill();
        } else if (type === "drain") {               // a chevron down
          g.moveTo(cx - 5, cy - 3); g.lineTo(cx, cy + 3); g.lineTo(cx + 5, cy - 3); g.stroke();
        }
        return c;
      }
      // the body
      var grd = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      grd.addColorStop(0, type === "rust" ? "#e8b890" : "#ffffff");
      grd.addColorStop(0.25, color);
      grd.addColorStop(1, shade(color, type === "glass" ? 0.25 : type === "rust" ? 0.62 : 0.45));
      g.fillStyle = grd;
      if (type === "glass") g.globalAlpha = 0.75;
      if (type === "portal") {
        g.fillStyle = "#120a3a";
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = color; g.lineWidth = 3;
        g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = "#b9b0ff"; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, r * 0.5, 0.3, Math.PI * 1.6); g.stroke();
        return c;
      }
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.lineWidth = 2; g.strokeStyle = rgba("#000000", 0.35); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.9)"; g.fillStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2;
      if (type === "bumper") {
        g.strokeStyle = "#ffe08a"; g.lineWidth = 2.5;
        g.beginPath(); g.arc(cx, cy, r - 3.5, 0, Math.PI * 2); g.stroke();
      } else if (type === "bomb") {
        g.fillStyle = spent ? "#9a9aa8" : "#ffb830";
        g.beginPath(); g.arc(cx + r * 0.35, cy - r * 0.55, 3, 0, Math.PI * 2); g.fill();
      } else if (type === "ice") {
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx - 5, cy); g.lineTo(cx + 5, cy); g.moveTo(cx, cy - 5); g.lineTo(cx, cy + 5); g.stroke();
      } else if (type === "magnet") {
        g.beginPath(); g.arc(cx, cy, r * 0.45, Math.PI * 0.1, Math.PI * 0.9, true); g.stroke();
      } else if (type === "fire") {
        g.fillStyle = "#fff1a8";
        g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 4, cy + 1); g.lineTo(cx, cy + 5); g.lineTo(cx - 4, cy + 1); g.closePath(); g.fill();
      } else if (type === "prism") {
        g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 5.5, cy + 4); g.lineTo(cx - 5.5, cy + 4); g.closePath(); g.fill();
      } else if (type === "lightning") {
        g.fillStyle = "#ffffff";
        g.beginPath(); g.moveTo(cx + 2, cy - 7); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy + 1);
        g.lineTo(cx - 2, cy + 7); g.lineTo(cx + 4, cy - 1); g.lineTo(cx, cy - 1); g.closePath(); g.fill();
      } else if (type === "lucky") {
        for (i = 0; i < 3; i++) {
          a = -Math.PI / 2 + i * Math.PI * 2 / 3;
          g.beginPath(); g.arc(cx + Math.cos(a) * 3.2, cy + Math.sin(a) * 3.2, 2.6, 0, Math.PI * 2); g.fill();
        }
      } else if (type === "echo") {
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(cx, cy, 3, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(cx, cy, 6.5, 0, Math.PI * 2); g.stroke();
      } else if (type === "mirror") {
        g.strokeStyle = "rgba(60,60,90,.8)";
        g.beginPath(); g.moveTo(cx - 5, cy + 5); g.lineTo(cx + 5, cy - 5); g.stroke();
      } else if (type === "golden") {
        g.fillStyle = "#fff6c0";
        g.beginPath();
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5;
          var rr = i % 2 ? 2.6 : 6;
          g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.closePath(); g.fill();
      } else if (type === "glass") {
        g.beginPath(); g.moveTo(cx - 5, cy - 2); g.lineTo(cx - 1, cy - 6); g.stroke();
      } else if (type === "rust") {                  // flakes
        g.fillStyle = "#4a2a18";
        g.beginPath(); g.arc(cx - 3, cy + 2, 2.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 4, cy - 1, 1.8, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 1, cy + 5, 1.5, 0, Math.PI * 2); g.fill();
      }
      return c;
    }
    function ballSprite() {
      var r = BALL_R, pad = 4, S = (r + pad) * 2, c = makeCanvas(S, S), g = c.getContext("2d");
      var grd = g.createRadialGradient(S / 2 - r * 0.35, S / 2 - r * 0.4, 1, S / 2, S / 2, r);
      grd.addColorStop(0, "#ffffff"); grd.addColorStop(0.3, "#ff6b6b"); grd.addColorStop(1, "#7a0f22");
      g.fillStyle = grd; g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fill();
      return c;
    }
    function shade(hex, k) {   // darken a #rrggbb by k
      var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      return "rgb(" + Math.round(r * (1 - k)) + "," + Math.round(g * (1 - k)) + "," + Math.round(b * (1 - k)) + ")";
    }

    /* The ground: the band's painted scene, cover-fit, a dark velvet panel
       where the board is so the pegs read, and the scrim under the HUD. The
       scene is remembered as painted or not, so a round that opened before
       the picture had decoded gets it on the next frame instead of never. */
    function sceneImage() { return ArtImages[sceneKey()]; }
    function sceneKey() { return ArtImages[BAND && BAND.scene] ? BAND.scene : Art.sceneKey(); }
    /* The ground is a full frame at view.dpr, and it only depends on the
       frame, the board's edges, which scene it wears and whether that
       picture has decoded — so a replay of the same level keeps it, and a
       new band or a late picture repaints the SAME canvas rather than
       allocating another one. A new size frees the old one first. */
    function buildBackground() {
      var img = sceneImage();
      var sig = [view.w, view.h, view.dpr, Layout.top, BL, BR, BOARD_TOP, GATE_BOTTOM,
                 sceneKey(), img && img.width ? 1 : 0].join("|");
      if (bgCanvas && sig === bgSig) return;
      bgSig = sig;
      var c;
      if (bgCanvas && bgCanvas.width === Math.ceil(view.w * view.dpr) && bgCanvas.height === Math.ceil(view.h * view.dpr)) {
        c = bgCanvas.getContext("2d");
        c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.clearRect(0, 0, view.w, view.h);
      } else {
        bgCanvas = freeCanvas(bgCanvas);
        bgCanvas = makeCanvas(view.w, view.h);
        c = bgCanvas.getContext("2d");
      }
      bgHasScene = !!(img && img.width);
      if (img && img.width) {
        var s = Math.max(view.w / img.width, view.h / img.height);
        var dw = img.width * s, dh = img.height * s;
        c.drawImage(img, (view.w - dw) / 2, (view.h - dh) / 2, dw, dh);
      } else {
        var g = c.createLinearGradient(0, 0, 0, view.h);
        g.addColorStop(0, "#4a1020"); g.addColorStop(1, "#1a050c");
        c.fillStyle = g; c.fillRect(0, 0, view.w, view.h);
      }
      var band = Layout.top + 60;
      var tg = c.createLinearGradient(0, 0, 0, band);
      tg.addColorStop(0, "rgba(0,0,0,0.6)"); tg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = tg; c.fillRect(0, 0, view.w, band);
      boardPanel(c, BL - 6, BOARD_TOP - 8, BW + 12, GATE_BOTTOM - BOARD_TOP + 16);
      // the chute line the balls fall from
      c.strokeStyle = "rgba(255,184,48,0.25)"; c.lineWidth = 2;
      c.setLineDash([8, 10]);
      c.beginPath(); c.moveTo(BL + 10, BOARD_TOP + 22); c.lineTo(BR - 10, BOARD_TOP + 22); c.stroke();
      c.setLineDash([]);
      // the shelf the hand rests on, at the foot of the frame
      var sh = c.createLinearGradient(0, GATE_BOTTOM + 8, 0, view.h);
      sh.addColorStop(0, "rgba(10,2,6,0)"); sh.addColorStop(0.35, "rgba(10,2,6,0.5)"); sh.addColorStop(1, "rgba(10,2,6,0.75)");
      c.fillStyle = sh; c.fillRect(0, GATE_BOTTOM + 8, view.w, view.h - GATE_BOTTOM - 8);
    }

    /* The board panel: the dark velvet the pegs are read on. */
    function boardPanel(c, x, y, w, h) {
      roundRect(c, x, y, w, h, 22);
      c.fillStyle = "rgba(24,2,10,0.62)"; c.fill();
      c.lineWidth = 3; c.strokeStyle = "rgba(255,184,48,0.55)"; c.stroke();
    }

    /* --- render ----------------------------------------------------------------- */
    function render() {
      if (!bgHasScene) { var img = sceneImage(); if (img && img.width) buildBackground(); }
      ctx.drawImage(bgCanvas, 0, 0, view.w, view.h);
      drawGauge();
      drawGates();
      drawAura();
      drawPegs();
      drawBars();
      drawArcs();
      if (jinx.wind) drawWind(BL, BR, BOARD_TOP + 34, GATE_TOP - 14, jinx.wind);
      if (jinx.razor) drawRazor(BL, BR, BOARD_TOP + 6, GATE_TOP);
      drawBalls();
      drawBooms();
      drawDeck();
      drawCharms();
      drawJinxChips();
      if (state === "cast") drawAim(tapX, BOARD_TOP + 8, chute && state === "cast" ? chute.c : null);
      if (ghost) drawGhost();
      drawOmen();
      drawOrbs();
      if (drag) {
        if (overBoard(drag)) drawAim(clampX(drag.x), BOARD_TOP + 8, null);
        drawCard(hand[drag.i], drag.x, drag.y - 20, drag.k, drag.tilt, true, drag.i);
      }
    }

    /* The objective, on the board itself: a fill rising from the gates toward
       the top as the score climbs, with the three stars' lines across it. The
       third star — 2.2x the objective — is drawn just under the chute and the
       first star sits at 45% of it, so a level's whole ladder is on the wall.
       The round plays on past the third star (`levelMaxed`), so the fill does
       too: at the same rate, through the third line and up to the panel's own
       top edge, which it reaches a little past 2.3x. */
    function drawGauge() {
      var top = BOARD_TOP + 34, base = GATE_TOP - 4;
      /* The gauge, the gates, each row of pegs and each card are the
         elements of the round's entrance (Enter): the board is the ground. */
      if (!Enter.begin(BL + BW / 2, (top + base) / 2)) return;
      if (endlessOn) {
        var live = state === "drop" || state === "finish";       // else the next wave's, still empty
        gaugeBody(BL, BR, BOARD_TOP - 8, top, base, live ? Math.max(0, waveScore) : 0, quotaFor(live ? wave : wave + 1), goalHit, true);
      } else gaugeBody(BL, BR, BOARD_TOP - 8, top, base, score, target, goalHit);
      Enter.end();
    }
    /* The gauge itself, between the board's edges `l` / `r`: `ceil` is the
       panel's top, `top` the third star's line, `base` the foot of the fill. */
    function gaugeBody(l, r, ceil, top, base, sc, goal, hit, one) {
      var w = r - l, h = base - top, full = goal * 2.2, room = base - ceil;
      var f = clamp(sc / full, 0, 1), fh = clamp(h * sc / full, 0, room);
      ctx.save();
      // clipped to the inside of the board panel (buildBackground), its rim left whole
      roundRect(ctx, l - 4.5, ceil + 1.5, w + 9, room + 8, 20.5); ctx.clip();
      var g = ctx.createLinearGradient(0, base - fh, 0, base);
      g.addColorStop(0, hit ? "rgba(255,184,48,0.20)" : "rgba(255,120,80,0.13)");
      g.addColorStop(1, hit ? "rgba(255,184,48,0.05)" : "rgba(255,120,80,0.03)");
      ctx.fillStyle = g; ctx.fillRect(l - 6, base - fh, w + 12, fh);
      if (fh < room - 1) {
        ctx.fillStyle = hit ? "rgba(255,230,150,0.7)" : "rgba(255,170,120,0.5)";
        ctx.fillRect(l - 6, base - fh - 2, w + 12, 3);
      }
      // the endless run's gauge has ONE line, the wave's quota, and the fill starts again with every wave
      var marks = one ? [1 / 2.2] : [1 / 2.2, 1.5 / 2.2, 1], labels = [goal, Math.round(goal * 1.5), Math.round(full)];
      ctx.font = font(18, 800); ctx.textAlign = "right"; ctx.textBaseline = "bottom";
      for (var i = 0; i < marks.length; i++) {
        var y = base - h * marks[i], on = f >= marks[i] - 0.0001;
        ctx.strokeStyle = on ? "rgba(255,220,120,0.7)" : "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(l + 8, y); ctx.lineTo(r - 8, y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = on ? "rgba(255,220,120,0.9)" : "rgba(255,255,255,0.3)";
        ctx.fillText(labels[i], r - 12, y - 2);
      }
      ctx.restore();
    }

    function drawGates() {
      ctx.save();
      for (var i = 0; i < 5; i++) {
        var g = gates[i];
        if (!Enter.begin(g.cx, GATE_TOP + GATE_H / 2)) continue;
        drawGate(g, i, g.held != null ? g.held : gateValue(g), boost.gold, GATE_TOP, g.held != null ? null : gateJinx(g, i));
        Enter.end();
      }
      ctx.restore();
    }
    /* One gate cell at `y`, wearing the value `v` (`gold`: Gold is in force). */
    function drawGate(g, i, v, gold, y, mark) {
      var x = g.x, w = g.w, shut = g.jackpot && v === 0;       // under a Lid
      var color = shut ? "#9aa0b4" : v < 0 ? "#c46bff" : g.jackpot ? "#ff4d6d" : gold ? "#ffe08a" : "#ffcf5a";
      // the cell
      roundRect(ctx, x + 3, y, w - 6, GATE_H, 10);
      ctx.fillStyle = shut ? "rgba(52,54,70,0.7)" : v < 0 ? "rgba(90,30,140,0.45)" : g.jackpot ? "rgba(255,77,109,0.22)" : "rgba(255,184,48,0.12)";
      ctx.fill();
      if (g.flash > 0) { ctx.fillStyle = rgba(color, 0.55 * g.flash); ctx.fill(); }
      ctx.lineWidth = 2; ctx.strokeStyle = rgba(color, 0.7); ctx.stroke();
      // the value
      ctx.font = font(g.jackpot ? 30 : 24, 900); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText((v < 0 ? "" : "+") + fmtNum(v), g.cx, y + GATE_H / 2 + (g.flash > 0 ? -3 * g.flash : 0));
      if (shut) {                       // the lid itself, and its knob
        roundRect(ctx, x + 1, y - 7, w - 2, 11, 5);
        ctx.fillStyle = "#9aa0b4"; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.stroke();
        ctx.fillStyle = "#d8dce8";
        ctx.beginPath(); ctx.arc(g.cx, y - 9, 5, 0, Math.PI * 2); ctx.fill();
      }
      /* under a jinx: the cell beats in the jinx's colour and wears its
         badge on its top edge (the lid is its own mark) */
      if (mark) {
        var jc = JINX[mark].color, jt = tAnim || 0;
        roundRect(ctx, x + 3, y, w - 6, GATE_H, 10);
        ctx.lineWidth = 3.5; ctx.strokeStyle = rgba(jc, 0.55 + 0.4 * Math.sin(jt * 5 + i)); ctx.stroke();
        if (mark !== "lid") {
          ctx.fillStyle = "#1a0610";
          ctx.beginPath(); ctx.arc(g.cx, y - 12, 13, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = jc; ctx.stroke();
          jinxGlyph(mark, g.cx, y - 12, 17, jc);
        }
      }
      // a gold pin at the seam
      if (i > 0) {
        ctx.fillStyle = "#ffcf5a";
        ctx.beginPath(); ctx.arc(x, y - 6, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.beginPath(); ctx.arc(x - 1.5, y - 8, 2, 0, Math.PI * 2); ctx.fill();
      }
    }

    function drawPegs() {
      var row = -1, on = false;   // one element per row of pegs
      for (var i = 0; i < pegs.length; i++) {
        if (pegs[i].row !== row) {
          if (on) Enter.end();
          row = pegs[i].row; on = Enter.begin(BL + BW / 2, pegs[i].y);
        }
        if (!on) continue;
        drawPeg(pegs[i]);
      }
      if (on) Enter.end();
    }
    function drawPeg(p) {
      if (p.dead) return;
      var t = tAnim || 0, type = p.hide ? "classic" : p.type;
      var sp = p.off ? sprites.off : !p.spent ? sprites[type] :
               type === "bomb" ? sprites.spent : type === "trap" ? sprites.trapShut :
               type === "mine" ? sprites.mineOut : sprites[type];
      var S = sp.width / view.dpr, k = 1 + p.flash * 0.35;
      // thrown back by a blast, and springing home (pegKick): drawn off its place
      var x = p.x, y = p.y;
      if (p.k0x || p.k0y) { var kk = pegKick(p); x += kk.x; y += kk.y; }
      if (TYPES[type].bad && !p.spent && !p.off) {              // a jinx peg breathes in its colour
        var hb = 0.5 + 0.5 * Math.sin(t * 4 + p.id), hs = (p.r + 15 + 5 * hb) * 2;
        ctx.globalAlpha = 0.5 + 0.3 * hb;
        ctx.drawImage(glowSprite(TYPES[type].color), x - hs / 2, y - hs / 2, hs, hs);
        ctx.globalAlpha = 1;
      }
      if (p.ghost) { ctx.save(); ctx.globalAlpha = 0.2; }       // a phantom peg
      if (type === "fire" || type === "magnet" || type === "golden") k *= 1 + 0.05 * Math.sin(t * 8 + p.id);
      if (type === "portal" || type === "vortex") {
        ctx.save(); ctx.translate(x, y); ctx.rotate(type === "vortex" ? -t * 5 : t * 3);
        ctx.drawImage(sp, -S / 2 * k, -S / 2 * k, S * k, S * k); ctx.restore();
      } else ctx.drawImage(sp, x - S / 2 * k, y - S / 2 * k, S * k, S * k);
      if (type === "mine" && !p.spent && !p.off) {   // armed: its core blinks
        ctx.fillStyle = rgba("#ff3b30", 0.35 + 0.35 * Math.sin(t * 9 + p.id));
        ctx.beginPath(); ctx.arc(x, y, p.r + 5, 0, Math.PI * 2); ctx.fill();
      }
      if (p.type === "glass" && p.cracks) {      // the cracks, one per hit taken
        ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + 6, y - 6);
        if (p.cracks > 1) { ctx.moveTo(x + 1, y + 1); ctx.lineTo(x - 2, y + 8); }
        ctx.stroke();
      }
      if (p.flash > 0.02) {
        ctx.strokeStyle = rgba("#ffffff", p.flash * 0.9); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, p.r + 4 + (1 - p.flash) * 14, 0, Math.PI * 2); ctx.stroke();
      }
      if (p.ghost) ctx.restore();
    }

    /* The bars of a barrier: a pale beam, peg to peg, on a dark edge. */
    function drawBars() {
      for (var i = 0; i < bars.length; i++) if (!bars[i].hide) drawBar(bars[i].x1, bars[i].y1, bars[i].x2, bars[i].y2, bars[i].flash);
    }
    function drawBar(x1, y1, x2, y2, flash) {
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba("#ff5c8a", 0.2 + 0.12 * Math.sin((tAnim || 0) * 4)); ctx.lineWidth = BAR_R * 2 + 18;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = "rgba(20,6,10,0.85)"; ctx.lineWidth = BAR_R * 2 + 4;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = flash > 0.02 ? "#fff6e0" : "#d8c6a8"; ctx.lineWidth = BAR_R * 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1 - 1.5, y1 - 2); ctx.lineTo(x2 - 1.5, y2 - 2); ctx.stroke();
      ctx.lineCap = "butt";
      // hazard stripes: a bar is no part of the board
      ctx.setLineDash([7, 9]);
      ctx.strokeStyle = "rgba(190,40,80,0.8)"; ctx.lineWidth = BAR_R * 2 - 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.setLineDash([]);
    }
    /* The wind: streaks crossing the board the way it blows. */
    function drawWind(l, r, top, bottom, dir) {
      var t = tAnim || 0, w = r - l, n = 13;
      ctx.lineCap = "round"; ctx.lineWidth = 4;
      for (var i = 0; i < n; i++) {
        var f = ((t * 0.55 + i * 0.37) % 1 + 1) % 1, x = dir > 0 ? l + f * w : r - f * w;
        var y = top + (bottom - top) * ((i * 0.618) % 1), len = 46 + (i % 3) * 22;
        ctx.strokeStyle = rgba(JINX.wind.color, 0.85 * Math.sin(f * Math.PI));
        ctx.beginPath(); ctx.moveTo(clamp(x - dir * len, l, r), y); ctx.lineTo(clamp(x, l, r), y); ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
    /* The razor walls: saw teeth down both edges of the board. */
    function drawRazor(l, r, top, bottom) {
      var t = tAnim || 0, a = 0.75 + 0.25 * Math.sin(t * 7), y;
      ctx.fillStyle = rgba(JINX.razor.color, a);
      ctx.beginPath();
      for (y = top; y < bottom - 9; y += 18) {
        ctx.moveTo(l - 4, y); ctx.lineTo(l + 9, y + 9); ctx.lineTo(l - 4, y + 18);
        ctx.moveTo(r + 4, y); ctx.lineTo(r - 9, y + 9); ctx.lineTo(r + 4, y + 18);
      }
      ctx.fill();
    }

    /* A Spark's arcs: a jagged white-blue line that flickers out. */
    function drawArcs() {
      for (var i = 0; i < arcs.length; i++) drawArc(arcs[i]);
    }
    function drawArc(a) {
      var f = a.t / 0.18, dx = a.x2 - a.x1, dy = a.y2 - a.y1, t0 = tAnim || 0;
      ctx.strokeStyle = rgba("#bff4ff", f); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x1, a.y1);
      for (var s = 1; s < 5; s++) {
        var t = s / 5, j = Math.sin(a.s + s * 2.3 + t0 * 40) * 9;
        ctx.lineTo(a.x1 + dx * t - dy / 60 * j, a.y1 + dy * t + dx / 60 * j);
      }
      ctx.lineTo(a.x2, a.y2); ctx.stroke();
    }

    function drawBalls() {
      var img = ArtImages["ball0" + clamp(wave, 1, 5)];
      for (var i = 0; i < balls.length; i++) drawBall(balls[i], img);
    }
    /* One ball, its heat ringed round it; `img` is the wave's painted ball. */
    function drawBall(b, img) {
      if (b.burn > 0 || b.frozen > 0 || b.charged > 0 || b.gold) {
        var c = b.gold ? "#ffd700" : b.burn > 0 ? "#ff7a1a" : b.frozen > 0 ? "#5ad8ff" : "#c46bff";
        ctx.fillStyle = rgba(c, 0.28 + 0.12 * Math.sin((tAnim || 0) * 14 + b.id));
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(c, 0.9); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.stroke();
        // a burning ball leaves embers
        if (b.burn > 0) {
          b.trail += 1;
          if (b.trail % 3 === 0) Fx.burst(b.x, b.y, { color: ["#ff7a1a", "#ffd166"], count: 1, speed: 40, life: .35, grav: -120, size: 3 });
        }
      }
      if (jinx && jinx.fuse && b.hits >= 0 && state === "drop") {      // a short fuse: what is left of it, round the ball
        var left = clamp(1 - b.hits / (FUSE_HITS * (boost.bouncy ? 2 : 1)), 0, 1);
        ctx.strokeStyle = rgba(JINX.fuse.color, 0.95); ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
      }
      if (b.cursed) {                   // a cursed ball: a violet ring round a ball gone dark
        ctx.strokeStyle = rgba(JINX.curse.color, 0.95); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); ctx.stroke();
      }
      if (img && img.width) {
        var s = (b.r + 3) * 2;
        ctx.drawImage(img, b.x - s / 2, b.y - s / 2, s, s);
      } else {
        var S = sprites.ball.width / view.dpr * b.r / BALL_R;
        ctx.drawImage(sprites.ball, b.x - S / 2, b.y - S / 2, S, S);
      }
      if (b.cursed || b.tar > 0) {
        ctx.fillStyle = b.cursed ? "rgba(26,6,40,0.78)" : "rgba(12,10,16," + (0.7 * Math.min(1, b.tar / 0.4)).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, Math.PI * 2); ctx.fill();
        if (b.cursed) {
          ctx.fillStyle = "#e7c8ff";
          ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - 1, b.r * 0.17, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(b.x + b.r * 0.35, b.y - 1, b.r * 0.17, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    /* The hand: five cards at the foot of the frame. Live and breathing while a card is
       to be picked, GREYED for the rest of the turn — from the card let go to
       the next wave's choice, nothing in the hand can be played, and a card
       that looks playable while it is not is a tap wasted. A card played
       leaves its slot EMPTY, a dashed hole, until the slot is dealt again;
       so does the card under the finger, in the colour of that card. */
    function drawDeck() {
      var choose = state === "choose" && !ended;
      var shake = deckShake > 0 ? Math.sin(deckShake * 60) * 6 * deckShake : 0;
      for (var i = 0; i < 5; i++) {
        var s = hand[i], def = s.key && !s.used ? CARDS[s.key] : null, held = drag && drag.i === i;
        var x = cardX(i) + shake, y = DECK_Y;
        if (choose) y -= 4 + 3 * Math.sin(tAnim * 3 + i * 0.9);
        if (!Enter.begin(x + CARD_W / 2, y + CARD_H / 2)) continue;
        if (!def || held) {
          roundRect(ctx, x + 4, DECK_Y + 4, CARD_W - 8, CARD_H - 8, 12);
          ctx.setLineDash([8, 8]); ctx.lineWidth = 2.5;
          ctx.strokeStyle = rgba(held ? def.color : "#ffffff", held ? 0.5 : 0.18); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          drawCard(s, x + CARD_W / 2 + s.dx, y + CARD_H / 2 + s.dy, 1 + s.pop * 0.18, 0, choose, i, !choose);
        }
        Enter.end();
      }
    }
    /* ONE CARD OF THE HAND, on the canvas — the same card as the DOM one
       (cardNode) at the hand's size: the kind's tag in the top-left corner,
       the rarity on the rim, the painted object glowing in the card's colour,
       the name on a plate. A `dim` card is one that cannot be played right
       now: the same card under a grey veil. */
    function drawCard(s, cx, cy, k, rot, live, i, dim) {
      var def = CARDS[s.key], K = KINDS[def.kind], R = RARITY[def.w];
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(k, k); ctx.translate(-CARD_W / 2, -CARD_H / 2);
      if (s.back) {                     // face down, under a Blindfold: the back, and nothing of the card
        roundRect(ctx, 0, 0, CARD_W, CARD_H, 14);
        ctx.fillStyle = "#1c0a22"; ctx.fill();
        ctx.lineWidth = 3.5; ctx.strokeStyle = JINX.blind.color; ctx.stroke();
        roundRect(ctx, 9, 9, CARD_W - 18, CARD_H - 18, 9);
        ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(JINX.blind.color, 0.6); ctx.stroke();
        ctx.font = font(62, 900); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = rgba("#ffffff", 0.75);
        ctx.fillText("?", CARD_W / 2, CARD_H / 2 + 3);
        if (dim) { roundRect(ctx, -2, -2, CARD_W + 4, CARD_H + 4, 15); ctx.fillStyle = "rgba(38,34,40,0.5)"; ctx.fill(); }
        ctx.restore();
        return;
      }
      // the body, tinted by the kind from the top
      roundRect(ctx, 0, 0, CARD_W, CARD_H, 14);
      ctx.fillStyle = "#22060f"; ctx.fill();
      var g = ctx.createLinearGradient(0, 0, 0, CARD_H);
      g.addColorStop(0, rgba(K.color, 0.34)); g.addColorStop(0.7, rgba(K.color, 0.04)); g.addColorStop(1, "rgba(0,0,0,0.25)");
      ctx.fillStyle = g; ctx.fill();
      // the glow behind the object
      var art = ctx.createRadialGradient(CARD_W / 2, 50, 4, CARD_W / 2, 50, 46);
      art.addColorStop(0, rgba(def.color, 0.5)); art.addColorStop(1, rgba(def.color, 0));
      ctx.fillStyle = art; ctx.fillRect(0, 0, CARD_W, CARD_H);
      // the rim is the rarity
      roundRect(ctx, 0, 0, CARD_W, CARD_H, 14);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = rgba(R.color, live ? 0.7 + 0.3 * Math.sin(tAnim * 5 + i) : 0.9);
      ctx.stroke();
      roundRect(ctx, 5, 5, CARD_W - 10, CARD_H - 10, 10);
      ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(R.color, 0.35); ctx.stroke();
      // the painted object
      var img = ArtImages[def.icon];
      if (img && img.width) {
        var sz = 58, ar = img.width / img.height, w = ar >= 1 ? sz : sz * ar, h = ar >= 1 ? sz / ar : sz;
        ctx.drawImage(img, CARD_W / 2 - w / 2, 50 - h / 2, w, h);
      } else {
        ctx.fillStyle = def.color;
        ctx.beginPath(); ctx.arc(CARD_W / 2, 50, 24, 0, Math.PI * 2); ctx.fill();
      }
      // the count: the share of the board a peg card turns, or the balls added
      var count = cardCount(def);
      if (count) {
        ctx.font = font(18, 900); ctx.textAlign = "right"; ctx.textBaseline = "top";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(count, CARD_W - 9, 8);
      }
      // the kind's tag, in its corner
      kindGlyph(def.kind, 20, 20, 15);
      // the name, on a plate of one line or two
      ctx.font = font(18, 900);
      var lines = nameSplit(upper(Lang.t(def.name)), CARD_W - 14);
      var ph = lines.length * 20 + 10;
      roundRect(ctx, 5, CARD_H - 5 - ph, CARD_W - 10, ph, 9);
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fill();
      ctx.fillStyle = "#ffe6a8";
      nameLines(lines, CARD_W / 2, CARD_H - 5 - ph / 2, CARD_W - 14);
      if (s.lock) {                     // chained by a Padlock: a veil, two chains and the lock
        roundRect(ctx, -2, -2, CARD_W + 4, CARD_H + 4, 15);
        ctx.fillStyle = "rgba(20,16,28,0.6)"; ctx.fill();
        ctx.save();
        roundRect(ctx, 0, 0, CARD_W, CARD_H, 14); ctx.clip();
        ctx.strokeStyle = "#aab0c4"; ctx.lineWidth = 7; ctx.setLineDash([10, 5]);
        ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(CARD_W + 4, CARD_H - 14);
        ctx.moveTo(CARD_W + 4, 14); ctx.lineTo(-4, CARD_H - 14); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        jinxGlyph("lock", CARD_W / 2, CARD_H / 2, 62, "#e8ecf8", true);
      }
      if (dim) {
        roundRect(ctx, -2, -2, CARD_W + 4, CARD_H + 4, 15);
        ctx.fillStyle = "rgba(38,34,40,0.68)"; ctx.fill();
      }
      ctx.restore();
    }
    function cardCount(def) {
      return def.pct ? def.pct + "%" : def.n ? "x" + def.n : "";
    }
    /* A name at the floor size, never under it: a second line when it does
       not fit, and only a word longer than the card on its own is narrowed. */
    function nameSplit(txt, room) {
      if (ctx.measureText(txt).width <= room || txt.indexOf(" ") < 0) return [txt];
      var words = txt.split(" "), best = null;
      for (var c = 1; c < words.length; c++) {
        var a = words.slice(0, c).join(" "), b = words.slice(c).join(" ");
        var wmax = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
        if (!best || wmax < best.w) best = { w: wmax, l: [a, b] };
      }
      return best.l;
    }
    function nameLines(lines, x, y, room) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var y0 = y - (lines.length - 1) * 10;
      for (var i = 0; i < lines.length; i++) {
        var w = ctx.measureText(lines[i]).width;
        if (w > room) {
          ctx.save(); ctx.translate(x, y0 + i * 20); ctx.scale(room / w, 1);
          ctx.fillText(lines[i], 0, 0); ctx.restore();
        } else ctx.fillText(lines[i], x, y0 + i * 20);
      }
    }
    /* The kind's tag: a disc in the kind's colour with its shape cut in
       dark — a peg, a wave, a charm's diamond, a trick's two cards. */
    function kindGlyph(kind, x, y, r) {
      ctx.save();
      ctx.fillStyle = KINDS[kind].color;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.stroke();
      var k = r / 12, ink = "#2a0612";
      ctx.translate(x - 12 * k, y - 12 * k); ctx.scale(k, k);
      ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      if (kind === "peg") {
        ctx.beginPath(); ctx.arc(12, 12, 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(12, 12, 8.6, 0, Math.PI * 2); ctx.stroke();
      } else if (kind === "wave") {
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(3, 13); ctx.bezierCurveTo(6, 5.5, 9, 5.5, 12, 13); ctx.bezierCurveTo(15, 20.5, 18, 20.5, 21, 13); ctx.stroke();
      } else if (kind === "charm") {
        ctx.beginPath(); ctx.moveTo(12, 3); ctx.lineTo(19.5, 12); ctx.lineTo(12, 21); ctx.lineTo(4.5, 12); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeRect(4, 4, 11, 11); ctx.fillRect(9.5, 9.5, 11, 11);
      }
      ctx.restore();
    }
    /* The charms in force, as a strip of chips between the board and the
       hand: a charm is a card that stays, and what stays must be seen. A new
       one appears when its orb lands on its place (castFx). */
    var CHIP = 30, CHIP_GAP = 8;
    function chipX(i) {
      var n = charmOrder.length, w = n * CHIP + (n - 1) * CHIP_GAP, x0 = view.w / 2 - w / 2;
      // the jinxes' tokens stand at the left end of the strip: the charms keep clear of them
      if (struck && struck.length) x0 = Math.max(x0, jinxChipX(struck.length - 1) + JCHIP * jinxK() / 2 + 18);
      return x0 + i * (CHIP + CHIP_GAP) + CHIP / 2;
    }
    function charmAt(p) {
      var y = CHARM_Y;
      if (!charmOrder || Math.abs(p.y - y) > CHIP / 2 + 10) return null;
      for (var i = 0; i < charmOrder.length; i++) if (Math.abs(p.x - chipX(i)) <= CHIP / 2 + 4) return charmOrder[i];
      return null;
    }
    function drawCharms() {
      var n = charmOrder.length;
      if (!n) return;
      var y = CHARM_Y;
      for (var i = 0; i < n; i++) {
        var key = charmOrder[i], def = CARDS[key], cx = chipX(i), C = charmKeep || charm;
        if (chipWait[key]) continue;
        var sz = CHIP * (1 + 0.5 * (chipPop[key] || 0));
        ctx.globalAlpha = charmKeep ? 0.35 : 1;       // asleep, under a Hush
        ctx.fillStyle = "rgba(26,10,36,0.85)";
        ctx.beginPath(); ctx.arc(cx, y, sz / 2 + 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,215,0,0.7)"; ctx.lineWidth = 2; ctx.stroke();
        var img = ArtImages[def.icon];
        if (img && img.width) ctx.drawImage(img, cx - sz / 2 + 3, y - sz / 2 + 3, sz - 6, sz - 6);
        if (C[key] > 1) {
          ctx.font = font(18, 900); ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffe08a";
          ctx.fillText("x" + C[key], cx + sz / 2 + 1, y + 8);
        }
      }
      ctx.globalAlpha = 1;
    }
    /* THE JINXES THAT STRUCK, as tokens at the left end of the same strip:
       a dark disc in a rim of the jinx's colour, lit while the jinx is in
       force and dimmed once it is spent. A tap opens its page (onDown). */
    function drawJinxChips() {
      for (var i = 0; i < struck.length; i++) {
        var st = struck[i], J = JINX[st.key], cx = jinxChipX(i), y = CHARM_Y;
        if (st.wait) continue;
        var jk = jinxK(), sz = JCHIP * jk * (1 + 0.5 * st.pop), on = inForce(st), b = 0.5 + 0.5 * Math.sin((tAnim || 0) * 5 + i);
        if (on) {                       // in force: it glows and beats
          ctx.globalAlpha = 0.45 + 0.3 * b;
          ctx.drawImage(glowSprite(J.color), cx - sz * 1.05, y - sz * 1.05, sz * 2.1, sz * 2.1);
        }
        ctx.globalAlpha = on ? 1 : 0.38;
        ctx.fillStyle = "#1a0610";
        ctx.beginPath(); ctx.arc(cx, y, sz / 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = J.color; ctx.lineWidth = 3; ctx.stroke();
        if (on) {
          ctx.strokeStyle = rgba(J.color, 0.2 + 0.6 * b); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, y, sz / 2 + 3 + 2 * b, 0, Math.PI * 2); ctx.stroke();
        }
        jinxGlyph(st.key, cx, y, sz - 12 * jk, J.color);
        ctx.globalAlpha = 1;
      }
    }
    /* A jinx's pictogram, in a box "s" wide round (cx, cy): the peg itself
       for a peg jinx, a few strokes for the others. "ink" paints it without
       the dark details a token's disc gives it. */
    function jinxGlyph(key, cx, cy, s, color, ink) {
      var i, a;
      if (JINX_PEGS[key]) {
        // past a token's size the peg is baked again, four times as big (sprites, freed with them)
        var big = s > 40, sp = big ? sprites["big-" + key] || (sprites["big-" + key] = pegSprite(key, false, 4)) : sprites[key];
        var S = sp.width / view.dpr / (big ? 4 : 1) * (s / 26);
        ctx.drawImage(sp, cx - S / 2, cy - S / 2, S, S);
        return;
      }
      var dark = "#1a0610";
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(s / 24, s / 24);
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      switch (key) {
        case "short":                 // three balls, the last one gone
          ctx.arc(-7.5, 0, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.lineWidth = 1.8; ctx.setLineDash([2, 2.6]); ctx.arc(7.5, 0, 3.2, 0, Math.PI * 2); ctx.stroke();
          break;
        case "barrier":               // a bar between two pegs
          ctx.lineWidth = 4; ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.stroke();
          ctx.beginPath(); ctx.arc(-7, -7, 3, 0, Math.PI * 2); ctx.arc(7, 7, 3, 0, Math.PI * 2); ctx.fill();
          break;
        case "roof":
          ctx.lineWidth = 4; ctx.moveTo(-9, 6); ctx.lineTo(0, -6); ctx.lineTo(9, 6); ctx.stroke();
          break;
        case "lid":                   // an exit, crossed out
          ctx.rect(-8, -6, 16, 12); ctx.moveTo(-4, -2.5); ctx.lineTo(4, 2.5); ctx.moveTo(4, -2.5); ctx.lineTo(-4, 2.5); ctx.stroke();
          break;
        case "penalty":               // an arrow down into an exit
          ctx.moveTo(0, -9); ctx.lineTo(0, 2); ctx.moveTo(-4.5, -2); ctx.lineTo(0, 3); ctx.lineTo(4.5, -2);
          ctx.moveTo(-8, 8); ctx.lineTo(8, 8); ctx.stroke();
          break;
        case "house":
          ctx.moveTo(-7, 8); ctx.lineTo(-7, -1); ctx.lineTo(0, -8); ctx.lineTo(7, -1); ctx.lineTo(7, 8); ctx.closePath(); ctx.stroke();
          break;
        case "wind":
          ctx.moveTo(-9, -5); ctx.lineTo(4, -5); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(5, -3.5); ctx.lineTo(9, 0); ctx.lineTo(5, 3.5);
          ctx.moveTo(-9, 5); ctx.lineTo(2, 5); ctx.stroke();
          break;
        case "tax":                   // a percent sign
          ctx.moveTo(-6, 8); ctx.lineTo(6, -8); ctx.stroke();
          ctx.beginPath(); ctx.arc(-5.5, -5, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(5.5, 5, 2.8, 0, Math.PI * 2); ctx.fill();
          break;
        case "ceiling":               // an arrow stopped by a bar
          ctx.moveTo(-8, -8); ctx.lineTo(8, -8); ctx.moveTo(0, 9); ctx.lineTo(0, -3); ctx.moveTo(-4.5, 1.5); ctx.lineTo(0, -3); ctx.lineTo(4.5, 1.5); ctx.stroke();
          break;
        case "fuse":                  // a ball on a lit fuse
          ctx.arc(-2, 3, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(2, -1.5); ctx.lineTo(6, -6); ctx.stroke();
          ctx.beginPath(); ctx.arc(8, -8, 2, 0, Math.PI * 2); ctx.fill();
          break;
        case "blackout": case "hush":   // a peg, or a charm, struck through
          if (key === "hush") { ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0); ctx.closePath(); }
          else ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
          ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke();
          break;
        case "blind":                 // an eye, struck through
          ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -8, 9, 0); ctx.quadraticCurveTo(0, 8, -9, 0);
          ctx.moveTo(-8, 8); ctx.lineTo(8, -8); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
          break;
        case "curse":                 // a ball with two eyes
          ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
          if (!ink) { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-3, -1, 1.9, 0, Math.PI * 2); ctx.arc(3, -1, 1.9, 0, Math.PI * 2); ctx.fill(); }
          break;
        case "lock":                  // a padlock
          ctx.rect(-6.5, -1, 13, 10); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -1, 4.4, Math.PI, 0); ctx.stroke();
          break;
        case "sinkhole":              // a hole, and what falls in
          ctx.ellipse(0, 3, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, -5, 2.4, 0, Math.PI * 2); ctx.fill();
          break;
        case "tarnish":               // a special turning plain
          ctx.arc(-7, 0, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-1.5, 0); ctx.lineTo(2.5, 0); ctx.stroke();
          ctx.beginPath(); ctx.lineWidth = 1.8; ctx.arc(7.5, 0, 3.2, 0, Math.PI * 2); ctx.stroke();
          break;
        case "pickpocket":            // a coin, minus
          ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.moveTo(-3.5, 0); ctx.lineTo(3.5, 0); ctx.stroke();
          break;
        case "razor":                 // saw teeth
          ctx.moveTo(-3, -10); ctx.lineTo(4, -6); ctx.lineTo(-3, -2); ctx.lineTo(4, 2); ctx.lineTo(-3, 6); ctx.lineTo(4, 10); ctx.stroke();
          break;
        case "phantom":
          ctx.setLineDash([3, 3.6]); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
          break;
        case "burn":                  // a flame
          ctx.moveTo(0, -9); ctx.quadraticCurveTo(8, 0, 4, 6); ctx.quadraticCurveTo(0, 10, -4, 6); ctx.quadraticCurveTo(-8, 0, 0, -9); ctx.fill();
          break;
        case "plague":                // one spreading to three
          for (i = 0; i < 3; i++) {
            a = -Math.PI / 2 + i * Math.PI * 2 / 3;
            ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
          }
          ctx.stroke();
          for (i = 0; i < 3; i++) {
            a = -Math.PI / 2 + i * Math.PI * 2 / 3;
            ctx.beginPath(); ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 2.8, 0, Math.PI * 2); ctx.fill();
          }
          break;
      }
      ctx.restore();
    }
    /* The card just let go: it shrinks into the chute where the wave leaves. */
    function drawGhost() {
      var f = ghost.t / 0.3, e = f * f;
      var x = ghost.x + (tapX - ghost.x) * e, y = ghost.y + (BOARD_TOP + 8 - ghost.y) * e;
      ctx.save(); ctx.globalAlpha = 1 - e;
      drawCard({ key: ghost.key, used: false }, x, y, ghost.k * (1 - 0.8 * e), 0, true, 0);
      ctx.restore();
    }

    /* Where the wave will fall from: a marker on the chute, and a dashed drop
       line under it. */
    function drawAim(x, y, charged) {
      var pulse = 0.6 + 0.4 * Math.sin((tAnim || 0) * 6);
      var c = charged || "#ffb830";
      if (c !== "#ffb830") {        // a wave card charged the chute: it glows in that card's colour
        ctx.fillStyle = rgba(c, 0.25 * pulse);
        ctx.beginPath(); ctx.arc(x, y - 4, 34, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = rgba(c, pulse);
      ctx.beginPath(); ctx.moveTo(x - 16, y - 18); ctx.lineTo(x + 16, y - 18); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(c, 0.35 * pulse); ctx.lineWidth = 3;
      ctx.setLineDash([6, 12]);
      ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x, y + 120); ctx.stroke();
      ctx.setLineDash([]);
    }

    /* --- the card, as DOM --------------------------------------------------------
       THE ONE BUILDER OF A FULL-SIZE CARD: the round's big card (openZoom)
       and the collection of the web build (packages/webshell/codex.js, which
       asks for it through `codex.node`) are the same node. It is authored at
       300 x 420 design px and scaled as a whole to the width asked for, so
       every size is one restyle of one layout. The look is the SKIN's
       PATCH (`.pk-card.s-patch`, composed in lab/pawko-patch.html): a body
       that clips (.pk-back) and everything else free to hang off the card —
       the kind's badge over a corner, the rarity's price tag on its string,
       the name's label wider than the card — plus what the card does, sewn
       under the label. A `ghost` is a card not unlocked yet: its own white
       silhouette, named ???, like an unowned sticker. */
    var FACE_W = 300;
    function artSrc(key) { return (CONFIG.art && CONFIG.art[key]) || ""; }
    function cardNode(key, opt) {
      opt = opt || {};
      var def = CARDS[key], K = KINDS[def.kind], R = RARITY[def.w];
      var w = opt.w || FACE_W, ghost = !!opt.ghost;
      var step = ghost ? 1 : R.step, grey = "#69718a";
      var box = document.createElement("div");
      box.className = "pk-cbox";
      box.style.width = w + "px"; box.style.height = Math.round(w * 1.4) + "px";
      var n = document.createElement("div");
      n.className = "pk-card s-patch k-" + def.kind + " r-" + step + (ghost ? " ghost" : "");
      n.style.setProperty("--sk", w / FACE_W);
      n.style.setProperty("--c", ghost ? grey : def.color);
      n.style.setProperty("--k", K.color);
      n.style.setProperty("--r", ghost ? grey : R.color);
      n.style.setProperty("--rbg", ghost ? grey : step === 4 ? RAINBOW : R.color);
      var src = artSrc(def.icon);
      n.innerHTML =
        '<div class="pk-back"><div class="pk-glow"></div></div>' +
        '<div class="pk-frame"></div>' +
        '<div class="pk-art">' + (src ? '<img alt="" draggable="false" src="' + src + '">' : "") + "</div>" +
        '<div class="pk-plate"><div class="pk-name"></div><div class="pk-kind"></div></div>' +
        '<div class="pk-desc"></div>' +
        '<div class="pk-tag"><svg viewBox="0 0 24 24" aria-hidden="true">' + KIND_SVG[def.kind] + "</svg></div>" +
        '<div class="pk-rar"><span><em></em></span></div>' +
        (cardCount(def) && !ghost ? '<div class="pk-num">' + cardCount(def) + "</div>" : "");
      n.querySelector(".pk-name").textContent = ghost ? "???" : upper(Lang.t(def.name));
      n.querySelector(".pk-kind").textContent = upper(Lang.t(K.name));
      n.querySelector(".pk-rar em").textContent = ghost ? "???" : upper(Lang.t(R.name));
      n.querySelector(".pk-desc").textContent = ghost ? "" : Lang.t(descOf(key));
      box.appendChild(n);
      return box;
    }
    /* What the card is, in the player's language, for whatever writes it
       next to the card: the collection's panel.
       What it DOES is sewn on the card itself, so it carries no `text`. */
    function cardInfo(key) {
      var def = CARDS[key], K = KINDS[def.kind], R = RARITY[def.w];
      return { name: Lang.t(def.name), color: def.color, lv: def.lv,
               chips: [{ text: Lang.t(K.name), color: K.color }, { text: Lang.t(K.span) },
                       { text: Lang.t(R.name), color: R.color }] };
    }

    /* THE BIG CARD, over the round — and nothing else. Like a card of
       games/stratideck's camp opened at full size (the barracks' file,
       packages/webshell/army.js), it FLIES OUT OF THE CARD THAT WAS TAPPED
       and grows into the middle of the frame, on a veil, with the motor's
       cross in the frame's top-right corner. No panel under it: what the
       card does is sewn on its face, and its rule is the guide's.

       Nothing on it is a control: the layer takes no pointer, so the next
       tap reaches the canvas and onDown puts it away. It does not stop the
       world — a card is read in a second, and a falling wave is still worth
       watching behind it. `from` is where it was tapped, in design px: its
       centre and its width. */
    var ZOOM_W = 480;
    function handRect(i) {
      var s = hand[i];
      return { x: cardX(i) + CARD_W / 2 + (s.dx || 0), y: DECK_Y + CARD_H / 2 + (s.dy || 0), w: CARD_W };
    }
    function openZoom(key, from) {
      closeZoom();
      var frame = document.getElementById("frame");
      if (!frame) return;
      var lay = document.createElement("div");
      lay.id = "pk-zoom";
      var card = cardNode(key, { w: ZOOM_W });
      lay.appendChild(card);
      /* drawn, not wired: the layer takes no pointer, so a tap on the cross
         reaches the canvas like any other and onDown puts the card away */
      Cross.corner(lay);
      frame.appendChild(lay);
      zoom = { node: lay, key: key };
      /* THE FLIGHT: the big card put back on the small one it came out of,
         then let go — the layer is the frame, so design px are its px */
      var dx = from ? from.x - view.w / 2 : 0, dy = from ? from.y - view.h / 2 : 60;
      var sc = from ? Math.max(0.1, from.w / ZOOM_W) : 0.6;
      card.style.transition = "none";
      card.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sc.toFixed(3) + ")";
      void card.offsetWidth;                // the start is laid out before the move
      card.style.transition = "";
      requestAnimationFrame(function () { lay.classList.add("on"); card.style.transform = ""; });
      Sound.clip("card", 0.35, 1.2);
    }
    function closeZoom() {
      if (!zoom) return;
      var n = zoom.node;
      zoom = null;
      n.classList.remove("on");
      setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 220);
    }

    /* THE COLLECTION'S CONTRACT (packages/webshell/codex.js): the books are
       the four kinds, a book's cards are listed by the level they join the
       pile at, and a card is unlocked once the board has opened that level. */
    var codex = {
      books: function () {
        var out = [];
        for (var i = 0; i < KIND_KEYS.length; i++) {
          var K = KINDS[KIND_KEYS[i]];
          out.push({ key: KIND_KEYS[i], label: Lang.t(K.plural), color: K.color });
        }
        return out;
      },
      items: function (book) {
        var out = [];
        for (var i = 0; i < CARD_KEYS.length; i++) {
          var k = CARD_KEYS[i];
          if (CARDS[k].kind === book) out.push({ id: k, lv: CARDS[k].lv });
        }
        out.sort(function (a, b) { return a.lv - b.lv; });
        return out;
      },
      node: cardNode,
      info: cardInfo
    };

    /* --- the guide: every rule, as pages (packages/webshell/guide.js) -----
       Every page SHOWS before it tells, and every picture is painted by the
       round's own renderers — drawPeg, drawBall, drawGate, drawCard,
       gaugeBody — with the round's `ctx` lent to a canvas of its own for the
       length of the call, so a peg read in the guide is the peg on the board.
       It may open before any round (the Help card on the title screen): the
       pictures build every peg, ball and gate they draw themselves and touch
       nothing of the round. A page's `lv` is the level that first deals the
       idea (the card's `lv`, or the level the tune first puts it on). */
    var PIC_W = 520, BOARD_W = 660;   // a page's picture, and the board's own width a scene is painted at
    function paintPic(W, H, fn) {
      var cv = document.createElement("canvas"), k = view.dpr || 1, keep = ctx;
      cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx = cv.getContext("2d"); ctx.scale(k, k);
      try { buildSprites(); fn(); } finally { ctx = keep; }
      return cv;
    }
    function fillIn(str, vals) {
      return String(str).replace(/\{(\w+)\}/g, function (m, k) { return vals[k] == null ? m : vals[k]; });
    }
    /* What the climb lerps a knob between, level 1 to level 30
       (web.levels.tune), or the knob as it stands where there is no climb. */
    function tuneOf(key, now) {
      var T = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.tune, r = T && T[key];
      return r ? r : [now, now];
    }
    function firstGoal() {
      var L = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.objective;
      return GOALS[1] || (L ? L.from : P.goal);
    }
    function pegAt(type, x, y, more) {
      var p = { x: x, y: y, type: type, r: TYPES[type].r || PEG_R, flash: 0, wait: 0, hide: false,
                spent: false, dead: false, cracks: 0, row: 0, id: 0 }, k;
      for (k in more || {}) p[k] = more[k];
      return p;
    }
    function ballAt(x, y, more) {
      var b = { x: x, y: y, r: BALL_R, burn: 0, frozen: 0, charged: 0, gold: false, id: 0, trail: 1 }, k;
      for (k in more || {}) b[k] = more[k];
      return b;
    }
    function ballImg() { var img = ArtImages.ball01; return img && img.width ? img : null; }
    /* Pegs close up, each with the ball it is about when it has one. */
    function pegsPic(items, Z) {
      var pad = 12, sum = 0, i;
      for (i = 0; i < items.length; i++) sum += items[i].ball ? 92 : 62;
      Z = Z || Math.min(3, (PIC_W - pad * 2) / sum);   // as big as the page lets them stand
      var W = pad * 2 + sum * Z, H = 64 * Z + pad * 2;
      return paintPic(Math.round(W), Math.round(H), function () {
        var x = pad;
        for (var j = 0; j < items.length; j++) {
          var it = items[j], cw = (it.ball ? 92 : 62) * Z;
          ctx.save();
          ctx.translate(x + cw / 2, H / 2); ctx.scale(Z, Z);
          var off = it.ball ? 11 : 0;
          drawPeg(pegAt(it.type, off, off, it.peg));
          if (it.ball) drawBall(ballAt(off - 19, off - 19, it.ball), ballImg());
          ctx.restore();
          x += cw;
        }
      });
    }
    /* A row of the hand's own cards (drawCard); a null key is a slot played. */
    function cardsPic(keys, k, mark) {
      k = k || 1.3;
      var cw = CARD_W * k, ch = CARD_H * k, gap = 12, pad = 12;
      var W = pad * 2 + keys.length * cw + (keys.length - 1) * gap, H = ch + pad * 2 + 8;
      return paintPic(Math.round(W), Math.round(H), function () {
        for (var i = 0; i < keys.length; i++) {
          var cx = pad + cw / 2 + i * (cw + gap), cy = H / 2;
          if (keys[i]) drawCard({ key: keys[i], used: false, back: mark === "back", lock: mark === i }, cx, cy, k, (i - (keys.length - 1) / 2) * 0.04, false, i);
          else {
            roundRect(ctx, cx - cw / 2 + 4, cy - ch / 2 + 4, cw - 8, ch - 8, 12);
            ctx.setLineDash([8, 8]); ctx.lineWidth = 2.5;
            ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      });
    }
    /* A stretch of the board, painted at the board's width and scaled to the
       page: `H` board px tall, `fn` drawing in board px. */
    function scenePic(H, fn) {
      var s = PIC_W / BOARD_W;
      return paintPic(PIC_W, Math.round(H * s), function () {
        ctx.scale(s, s);
        boardPanel(ctx, 3, 3, BOARD_W - 6, H - 6);
        fn();
      });
    }
    /* Staggered rows of classic pegs (buildPegs' pitch), `types` naming the
       odd peg out: { "row,col": type }. */
    function pegRows(y0, n, types) {
      for (var r = 0; r < n; r++) {
        var odd = r % 2, m = odd ? 9 : 10, x0 = PITCH_X / 2 + (odd ? PITCH_X / 2 : 0);
        for (var c = 0; c < m; c++) {
          var t = types && types[r + "," + c], more = null;
          if (t && typeof t === "object") { more = t; t = t.type; }
          if (more && more.dead) continue;
          drawPeg(pegAt(t || "classic", x0 + c * PITCH_X, y0 + r * PITCH_Y, more));
        }
      }
    }
    /* Where pegRows put the peg (r, c), for what a picture lays over the rows. */
    function rowX(r, c) { return PITCH_X / 2 + (r % 2 ? PITCH_X / 2 : 0) + c * PITCH_X; }
    function gateRow(vals, y, flash) {
      var cells = cellsOf(vals, [0.24, 0.20, 0.12, 0.20, 0.24], 0, BOARD_W);
      for (var i = 0; i < 5; i++) {
        if (flash === i) cells[i].flash = 0.7;
        drawGate(cells[i], i, cells[i].val, false, y);
      }
    }
    function firstGates(malus) {
      var e = tuneOf("play.gate.edge", P.gate.edge)[0], m = tuneOf("play.gate.mid", P.gate.mid)[0];
      var j = tuneOf("play.gate.jackpot", P.gate.jackpot)[0], x = tuneOf("play.gate.malus", P.gate.malus)[0];
      return [malus ? x : e, m, j, m, malus > 1 ? x : e];
    }
    function playPic() {
      return scenePic(400, function () {
        ctx.strokeStyle = "rgba(255,184,48,0.25)"; ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.beginPath(); ctx.moveTo(10, 22); ctx.lineTo(BOARD_W - 10, 22); ctx.stroke();
        ctx.setLineDash([]);
        pegRows(80, 4, { "1,4": "fire", "2,2": "bumper", "3,6": "ice" });
        var img = ballImg();
        drawBall(ballAt(296, 64), img); drawBall(ballAt(318, 118, { burn: 1 }), img); drawBall(ballAt(270, 176), img);
        drawAim(296, 16, null);
        gateRow(firstGates(0), 320, null);
      });
    }
    function gatesPic(malus, flash) {
      return scenePic(200, function () {
        pegRows(36, 2, null);
        if (flash != null) drawBall(ballAt(BOARD_W / 2, 104), ballImg());
        gateRow(firstGates(malus), 124, flash);
      });
    }
    function gaugePic() {
      var goal = firstGoal();
      return paintPic(PIC_W, 240, function () {
        boardPanel(ctx, 4, 4, PIC_W - 8, 232);
        gaugeBody(10, PIC_W - 10, 12, 40, 226, goal * 1.75, goal, true);
        // the pegs stand clear of the figures, which are read on the right
        for (var r = 0; r < 3; r++) {
          for (var c = 0; c < 6; c++) drawPeg(pegAt("classic", 34 + c * PITCH_X + (r % 2) * PITCH_X / 2, 70 + r * 62));
        }
      });
    }
    function sparkPic() {
      var Z = 1.7;
      return paintPic(Math.round(250 * Z), Math.round(170 * Z), function () {
        ctx.scale(Z, Z);
        var cx = 125, cy = 70, at = [[-66, 0], [66, 0], [-33, 60], [33, 60], [-33, -60], [33, -60]], i;
        for (i = 0; i < 3; i++) drawArc({ x1: cx, y1: cy, x2: cx + at[i][0], y2: cy + at[i][1], t: 0.18, s: i * 31 });
        for (i = 0; i < at.length; i++) drawPeg(pegAt("classic", cx + at[i][0], cy + at[i][1], { flash: i < 3 ? 0.5 : 0 }));
        drawPeg(pegAt("lightning", cx, cy));
      });
    }
    function bandPic(i) {
      var src = artSrc(CONFIG.bands[i] && CONFIG.bands[i].scene);
      return src || null;
    }
    function bandName(i) {
      var B = CONFIG.web && CONFIG.web.levels && CONFIG.web.levels.bands;
      var names = B && (B[Lang.code()] || B.en);
      return names && names[i] ? names[i] : fillIn(Lang.t("Levels {a} to {b}"), { a: i * 6 + 1, b: i * 6 + 6 });
    }
    function bandChapter(i, text) {
      var a = i * 6 + 1;
      return { key: "band" + (i + 1), label: bandName(i), pages: [
        { id: "band" + (i + 1), title: fillIn(Lang.t("Levels {a} to {b}"), { a: a, b: a + 5 }), lv: a,
          pic: function () { return bandPic(i); }, text: text }
      ] };
    }
    /* A bomb going off in the middle of a few pegs: the blast's two rings
       (explode's), and the balls inside its reach thrown straight out
       from it, each with its dotted run. */
    function bombPic() {
      return paintPic(PIC_W, 330, function () {
        boardPanel(ctx, 4, 4, PIC_W - 8, 322);
        var bx = PIC_W / 2, by = 165, r, j, k, x, y, a, i, d, ang = [-2.45, -0.3, 1.65];
        for (k = -2; k <= 2; k++) {
          for (j = -5; j <= 5; j++) {
            x = bx + j * PITCH_X + (k % 2 ? PITCH_X / 2 : 0); y = by + k * PITCH_Y;
            if (x < 24 || x > PIC_W - 24 || Math.hypot(x - bx, y - by) < 78) continue;
            drawPeg(pegAt("classic", x, y));
          }
        }
        ctx.strokeStyle = rgba("#ff8a3c", 0.55); ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(bx, by, BLAST_REACH * 1.15, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(bx, by, BLAST_REACH * 0.85, 0, Math.PI * 2); ctx.stroke();
        drawPeg(pegAt("bomb", bx, by, { flash: 0.6 }));
        for (i = 0; i < ang.length; i++) {
          for (d = 34; d < 92; d += 14) {
            ctx.fillStyle = rgba("#ffffff", 0.3 + 0.5 * (d - 34) / 58);
            ctx.beginPath(); ctx.arc(bx + Math.cos(ang[i]) * d, by + Math.sin(ang[i]) * d, 3.5, 0, Math.PI * 2); ctx.fill();
          }
          drawBall(ballAt(bx + Math.cos(ang[i]) * 104, by + Math.sin(ang[i]) * 104), ballImg());
        }
      });
    }
    // A dotted line between two points, as a ball's run or a copy's link.
    function dotLine(x1, y1, x2, y2, n, color) {
      for (var i = 1; i < n; i++) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    /* The mirror next to a fire peg, and a ball catching fire off the
       mirror; below it a ball that hit ice, then the echo, frozen again. */
    function copiersPic() {
      var Z = 2;
      return paintPic(PIC_W, 310, function () {
        boardPanel(ctx, 4, 4, PIC_W - 8, 302);
        ctx.scale(Z, Z);
        var img = ballImg();
        drawPeg(pegAt("fire", 70, 44)); drawPeg(pegAt("mirror", 138, 44));
        dotLine(84, 44, 124, 44, 4, "rgba(255,255,255,0.7)");
        drawBall(ballAt(172, 44, { burn: 1 }), img);
        drawPeg(pegAt("ice", 70, 108)); drawPeg(pegAt("echo", 138, 108));
        dotLine(84, 108, 124, 108, 4, "rgba(255,255,255,0.7)");
        drawBall(ballAt(172, 108, { frozen: 1 }), img);
      });
    }
    function mulRow(label, type, color) { return [Lang.t(label), "x" + TYPES[type].mul, color]; }
    /* A ball jammed between the wall and a peg, and the blast that busts the
       peg (drawBoom, a moment after it went off). */
    function jamPic() {
      return scenePic(250, function () {
        pegRows(60, 3, { "1,0": { type: "classic", dead: true } });
        var x = rowX(1, 0) - PITCH_X / 2, y = 60 + PITCH_Y;
        drawBoom({ x: x, y: y, c: "#ffd166", k: 0.85, t: 0.13, sparks: [], smoke: [], rot: 0.4 });
        drawBall(ballAt(x + 44, y - 58), ballImg());
      });
    }
    function glyphPic(key) {
      var J = JINX[key];
      return paintPic(220, 220, function () {
        ctx.fillStyle = "#1a0610";
        ctx.beginPath(); ctx.arc(110, 110, 96, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = J.color; ctx.lineWidth = 6; ctx.stroke();
        jinxGlyph(key, 110, 110, 128, J.color);
      });
    }
    /* Four tokens in a row, as the strip under the board shows them. */
    function tokensPic() {
      var keys = ["rust", "wind", "lid", "trap"];
      return paintPic(PIC_W, 150, function () {
        boardPanel(ctx, 4, 4, PIC_W - 8, 142);
        for (var i = 0; i < keys.length; i++) {
          var cx = PIC_W / 2 + (i - 1.5) * 110, J = JINX[keys[i]];
          ctx.fillStyle = "#1a0610";
          ctx.beginPath(); ctx.arc(cx, 75, 42, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = J.color; ctx.lineWidth = 4; ctx.stroke();
          jinxGlyph(keys[i], cx, 75, 58, J.color);
        }
      });
    }
    /* A JINX'S PICTURE: what it does to the board, painted by the round's
       own renderers wherever the board shows it, its pictogram otherwise. */
    function jinxPic(key) {
      var img = ballImg(), g;
      if (JINX_PEGS[key]) {
        return pegsPic(key === "rust" || key === "leech" || key === "drain" || key === "mine" ?
                       [{ type: key }, { type: "classic" }, { type: key }] : [{ type: key, ball: {} }, { type: key }]);
      }
      switch (key) {
        case "barrier":
          return scenePic(300, function () {
            pegRows(50, 4, null);
            drawBar(rowX(0, 3), 50, rowX(1, 3), 110, 0); drawBar(rowX(1, 3), 110, rowX(2, 4), 170, 0); drawBar(rowX(2, 4), 170, rowX(3, 4), 230, 0);
            drawBall(ballAt(rowX(1, 3) + 12, 62), img);
          });
        case "roof":
          return scenePic(340, function () {
            pegRows(40, 4, null);
            drawBar(rowX(1, 4), 100, rowX(2, 4), 160, 0); drawBar(rowX(2, 4), 160, rowX(3, 3), 220, 0);
            drawBar(rowX(1, 4), 100, rowX(2, 5), 160, 0); drawBar(rowX(2, 5), 160, rowX(3, 4), 220, 0);
            gateRow(firstGates(0), 268, null);
          });
        case "lid": case "penalty": case "house":
          g = firstGates(0);
          if (key === "lid") g[2] = 0;
          else if (key === "penalty") g[1] = tuneOf("play.gate.malus", P.gate.malus)[0];
          else g = [g[0] / 2, g[1] / 2, g[2] / 2, g[3] / 2, g[4] / 2];
          return scenePic(200, function () { pegRows(36, 2, null); gateRow(g, 124, null); });
        case "wind":
          return scenePic(260, function () {
            pegRows(50, 3, null);
            tAnim = 0.4; drawWind(8, BOARD_W - 8, 30, 220, 1);
            drawBall(ballAt(300, 80), img); drawBall(ballAt(372, 142), img);
          });
        case "razor":
          return scenePic(260, function () {
            pegRows(50, 3, null);
            drawRazor(6, BOARD_W - 6, 12, 246);
            drawBall(ballAt(30, 96), img);
          });
        case "phantom":
          return scenePic(200, function () {
            pegRows(46, 2, { "0,2": { type: "classic", ghost: true }, "0,5": { type: "classic", ghost: true }, "0,6": { type: "classic", ghost: true },
                             "1,1": { type: "classic", ghost: true }, "1,4": { type: "classic", ghost: true }, "1,7": { type: "classic", ghost: true } });
            drawBall(ballAt(rowX(0, 5), 52), img);
          });
        case "blackout":
          return scenePic(200, function () {
            pegRows(46, 2, { "0,2": "fire", "0,4": { type: "fire", off: true }, "0,7": { type: "ice", off: true },
                             "1,1": { type: "bumper", off: true }, "1,5": "bumper", "1,6": "ice" });
          });
        case "sinkhole":
          return scenePic(260, function () {
            pegRows(46, 3, { "0,4": { dead: true }, "0,5": { dead: true }, "1,3": { dead: true }, "1,4": { dead: true },
                             "1,5": { dead: true }, "2,4": { dead: true }, "2,5": { dead: true } });
          });
        case "curse":
          return pegsPic([{ type: "classic", ball: { cursed: true } }, { type: "fire", ball: { cursed: true } }]);
        case "blind": return cardsPic(["fire", "gold", "magnet"], 1.3, "back");
        case "lock":  return cardsPic(["fire", "gold", "magnet"], 1.3, 1);
        case "burn":  return cardsPic(["fire", null, "magnet"], 1.3);
      }
      return glyphPic(key);
    }
    function jinxPages() {
      var out = [];
      for (var i = 0; i < JINX_KEYS.length; i++) {
        (function (k) {
          out.push({ id: "jinx-" + k, title: Lang.t(JINX[k].name), lv: JINX[k].lv,
                     pic: function () { return jinxPic(k); }, text: Lang.t(JINX[k].text) });
        })(JINX_KEYS[i]);
      }
      return out;
    }
    var guide = {
      chapters: function () {
        return [
          { key: "basics", label: Lang.t("The basics"), pages: [
            { id: "play", title: Lang.t("Play a card"), pic: playPic,
              text: Lang.t("Drag a card from your hand onto the board. The wave drops where you let go.") },
            { id: "score", title: Lang.t("Points and global multiplier"),
              pic: function () { return pegsPic([{ type: "classic", ball: {} }, { type: "fire" }, { type: "bumper" }]); },
              text: Lang.t("Each peg a ball touches scores its points, multiplied by the current global multiplier.") },
            { id: "hand", title: Lang.t("Your hand"), pic: function () { return cardsPic(["bomb", "gold", "magnet", null], 1); },
              text: Lang.t("Tap a card to read it.\n\nA level always deals the same pile.") },
            { id: "objective", title: Lang.t("Objective and stars"), pic: gaugePic,
              text: Lang.t("Three stars don't end the game. Play on to the last ball to push your score.") },
            { id: "jam", title: Lang.t("Jammed ball"), pic: jamPic,
              rows: [[Lang.t("Busted peg"), "x" + JAM_PAY, "#ffd166"]],
              text: Lang.t("A ball that gets stuck blows up the peg it rests on. That peg is gone for the game, but its blast pays fifty classic pegs.") }
          ] },
          { key: "gates", label: Lang.t("The exits"), pages: [
            { id: "gates", title: Lang.t("The exits"), pic: function () { return gatesPic(0, 2); },
              text: Lang.t("Every ball ends up in an exit. The global multiplier also applies to the exit's value.") },
            { id: "malus", title: Lang.t("Penalty exit"), lv: 4, pic: function () { return gatesPic(1, null); },
              text: Lang.t("For one wave, the Gold card makes penalty exits pay points too, while All in turns the edge exits into penalty exits.") }
          ] },
          { key: "cards", label: Lang.t("The cards"), pages: [
            { id: "kind-peg", title: Lang.t("Peg cards"), lv: 1, pic: function () { return cardsPic(["fire", "ice", "bumper"]); },
              text: Lang.t("A peg card turns some classic pegs into special ones until the end of the game.") },
            { id: "kind-wave", title: Lang.t("Wave cards"), lv: 1, pic: function () { return cardsPic(["double", "gold", "balls"]); },
              text: Lang.t("A wave card only works for the next volley of balls.") },
            { id: "mult", title: Lang.t("The global multiplier cards"), lv: 2, pic: function () { return cardsPic(["golden", "fever", "lastCall"]); },
              text: Lang.t("The global multiplier at the top right can get extra values or additional bonuses.\n\nThe global multiplier applies live. Every hit and every exit is multiplied by the value at that moment.\n\nMost bonuses tied to the global multiplier last only one wave. The value may therefore be reset at the end of a wave. Charms, on the other hand, last for the whole game.") },
            { id: "kind-charm", title: Lang.t("Charms"), lv: 3, pic: function () { return cardsPic(["clover", "wildfire", "collector"]); },
              text: Lang.t("A charm stays until the end of the game. Additional copies can stack, along with their effects.") },
            { id: "kind-meta", title: Lang.t("Tricks"), lv: 7, pic: function () { return cardsPic(["blueprint", "recycler"]); },
              text: Lang.t("The Copy spell plays the last card again, whereas Recall puts that card back in your hand.") },
            { id: "rarity", title: Lang.t("Rarity"), pic: function () { return cardsPic(["fire", "prism", "portal", "chain"], 1); },
              text: Lang.t("The rarer the card, the less often the pile deals it.") }
          ] },
          { key: "pegs", label: Lang.t("Special pegs"), pages: [
            { id: "heat", title: Lang.t("Fire and ice"), lv: 1,
              pic: function () { return pegsPic([{ type: "fire", ball: { burn: 1 } }, { type: "ice", ball: { frozen: 1 } }]); },
              rows: [mulRow("Fire or ice peg", "fire"), [Lang.t("A burning ball"), Lang.t("+0.5 classic peg a hit"), "#ff7a1a"],
                     [Lang.t("A frozen ball"), Lang.t("+1 classic peg a hit"), "#5ad8ff"]],
              text: Lang.t("A fire peg sets the ball on fire. An ice peg slows the ball down by freezing it.\n\nFire and ice cancel each other out. Be careful though, as Thermal shock creates an explosion.") },
            { id: "bumper", title: Lang.t("Bumpers and magnets"), lv: 1,
              pic: function () { return pegsPic([{ type: "bumper" }, { type: "magnet", ball: { charged: 1 } }]); },
              rows: [mulRow("Bumper", "bumper"), mulRow("Magnet", "magnet"), [Lang.t("A charged ball"), Lang.t("x2 a hit"), "#c46bff"]],
              text: Lang.t("A magnet pulls balls in and charges them. A charged ball pays double the points and also pulls the other balls.") },
            { id: "bomb", title: Lang.t("Bombs"), lv: 1,
              pic: bombPic,
              rows: [mulRow("Bomb", "bomb")],
              text: Lang.t("A bomb goes off once a wave and blasts away every ball near it.") },
            { id: "prism", title: Lang.t("Prisms and Midas"), lv: 2,
              pic: function () { return pegsPic([{ type: "prism", ball: {} }, { type: "golden" }]); },
              rows: [mulRow("Prism", "prism")],
              text: Lang.t("A prism splits a ball in two. The halves can't split again.\n\nMidas adds +0.1 to the global multiplier on every hit, until the end of the wave.") },
            { id: "lucky", title: Lang.t("Lucky pegs"), lv: 3,
              pic: function () { return pegsPic([{ type: "lucky", ball: {} }, { type: "lucky" }]); },
              text: Lang.t("One hit in four on a lucky peg pays ten times as much.\n\nClover doubles the chance of a \"lucky peg\", so it goes to one hit in two. Clover also doubles the number of golden balls.") },
            { id: "spark", title: Lang.t("Sparks"), lv: 4, pic: sparkPic,
              rows: [mulRow("Spark", "lightning")],
              text: Lang.t("A spark zaps its three nearest pegs, which go off as if a ball hit them.") },
            { id: "glass", title: Lang.t("Glass"), lv: 5,
              pic: function () { return pegsPic([{ type: "glass" }, { type: "glass", peg: { cracks: 1 } }, { type: "glass", peg: { cracks: 2 } }]); },
              rows: [mulRow("Glass", "glass")],
              text: Lang.t("A glass peg pays five times the points of a classic peg, but it breaks completely on its third hit for the whole game.\n\nWith Shards, each broken glass peg adds +0.5 to the global multiplier.") },
            { id: "copiers", title: Lang.t("Echo and mirror"), lv: 7,
              pic: copiersPic,
              text: Lang.t("An echo replays the last special the ball hit.\n\nA mirror copies the special next to it.") },
            { id: "portal", title: Lang.t("Portals and spikes"), lv: 8,
              pic: function () { return pegsPic([{ type: "portal", ball: {} }, { type: "spike" }]); },
              rows: [mulRow("Portal", "portal"), mulRow("Spike", "spike", "#ff3355")],
              text: Lang.t("A portal sends the ball back up to the top, three times at most.\n\nA spike destroys the ball but pays fifty classic pegs for it.") }
          ] },
          { key: "jinx", label: Lang.t("Jinxes"), pages: [
            { id: "jinx", title: Lang.t("Jinxes"), lv: 2, pic: tokensPic,
              text: Lang.t("From level 2, a jinx can strike the board between two waves. Tap its token under the board to read what it does.") }
          ].concat(jinxPages()) },
          bandChapter(0, Lang.t("After level 1, every level adds new cards.")),
          bandChapter(1, Lang.t("At level 12, Recall and All in complete the set.")),
          bandChapter(2, fillIn(Lang.t("No new cards here. The pile now deals from all {n}."), { n: CARD_KEYS.length })),
          bandChapter(3, Lang.t("From level 22, both edge exits take points away.")),
          bandChapter(4, Lang.t("On every level of the last band, both edge exits are penalty exits."))
        ];
      }
    };

    /* --- the end ------------------------------------------------------------------ */
    function onTimeUp() { endRun(CONFIG.copy.timeUp); }
    function endRun(title) {
      if (ended) return;
      ended = true;
      closeZoom();
      balls = []; spawnQ = []; pend = [];
      var best = Math.max(score, Store.get("bestScore", 0));
      if (endlessOn) {
        /* the run ended on a wave under its quota: the waves survived are the
           ones before it, and the missed quota is one row, banked / asked */
        var left = Math.max(0, (missedWave || wave) - 1), q = quotaFor(missedWave || wave);
        endRound({
          title: "Quota missed",
          variant: "",
          score: score,
          stars: left >= ENDLESS_FACE[1] ? 3 : left >= ENDLESS_FACE[0] ? 2 : left >= 1 ? 1 : 0,
          rows: [
            { label: "Waves", value: left, grade: "accent" },
            { label: "Quota", value: fmtNum(Math.max(0, waveScore)) + "/" + fmtNum(q), grade: "gold" },
            { label: "Best global multiplier", value: fmtMult(bestMult) },
            { label: "Best score", value: best, grade: "gold" }
          ],
          track: { score: score, hits: hits, gates: gateScore, waves: left, mult: bestMult }
        });
        return;
      }
      var stars = score >= target * 2.2 ? 3 : score >= target * 1.5 ? 2 : score >= target ? 1 : 0;
      endRound({
        title: stars === 3 ? CONFIG.copy.jackpot : title,
        variant: stars === 3 ? "win" : "",
        score: score,
        stars: stars,
        rows: [
          { label: "Best global multiplier",  value: fmtMult(bestMult), grade: "accent" },
          { label: "Peg hits",   value: hits },
          { label: "Best wave",  value: bestWave },
          { label: "Best score", value: best, grade: "gold" }
        ],
        track: { score: score, hits: hits, gates: gateScore, waves: wave, mult: bestMult }
      });
    }

    /* The third star does not end a pawko round: the score is what a broken
       combination is chased for, so the level layer is told to play on
       (`levelMaxed`) and the round runs to the last ball of the last wave.
       It is said as a notice — the level's event, not the player's shot —
       whose line in the log opens the page of the stars. */
    function levelMaxed() {
      Notify.say("Three stars!", { sub: "Play on for the score", kind: "good", icon: "star", guide: "objective" });
      return true;
    }

    /* The web target's level layer: `applyLevel` hands the climb's `d` before
       the round (the objective on the wall comes from it), `levelMaxed` keeps
       the round going past the third star, and `levelWon` is how the round
       would end through the game's own result. Ignored by the playable. */
    /* THE FIRST CARD, coached on the very first launch (the web shell's
       Coach): one drag, from a card of the hand to the middle of the board,
       which is how every wave is thrown. The card is the first one the board
       will accept (a trick copies the last card and Last call waits for the
       last wave, so neither is a first move). No freeze: the game waits for
       the card on its own. Done once a card has been played. */
    function coach() {
      function pick() {
        for (var i = 0; i < hand.length; i++) {
          var k = hand[i].key;
          if (k && !hand[i].used && CARDS[k].kind !== "meta" && k !== "lastCall") return i;
        }
        return 0;
      }
      return [{
        gesture: "drag",
        when: function () { return state === "choose" && !ended && !!hand[pick()].key; },
        at: function () { var r = handRect(pick()); return { x: r.x, y: r.y }; },
        to: function () { return { x: clampX(view.w / 2), y: BOARD_TOP + 140 }; },
        done: function () { return played > 0; }
      }];
    }

    return { reset: reset, onDown: onDown, onMove: onMove, onUp: onUp, update: update, render: render,
             onTimeUp: onTimeUp, onResize: onResize, applyLevel: applyLevel,
             levelMaxed: levelMaxed, levelWon: endRun, levelGoal: levelGoal, codex: codex, guide: guide, coach: coach };
  })();

