/*
  webshell — the front end the `web` target adds on top of the motor.

  Loaded only by `node tools/build/build.mjs --target=web`. It reads the motor
  through window.__WEB__, which the web build injects into the bootstrap; on a
  playable build neither this file nor that object exists. The motor itself
  knows nothing about it: a target adds its own layer, it never patches the
  motor. That handle is a plain list of references — every behaviour below is
  the web front end's own, so this is the one file to edit to change how a
  finished game presents itself, and all thirteen change together.

  What it turns the intro into — one shape for every game:

    the game's backdrop    the painted background the game already embeds
                           (ASSETS.images.bg, from assets/image/master/) behind the
                           menu, or — for a game that ships no picture — the
                           very gradient its SKIN paints the game view with.
                           Nothing of the world is drawn: no entity, no
                           Game.reset(), so the menu cannot break on what a
                           game does outside a round.
    the title, breathing   the SKIN's own #intro-title, wrapped in a node the
                           webshell animates so the game's look is untouched
    a menu, bottom right   PLAY / LEADERBOARD / OPTIONS / HELP, stacked, flush
                           right. PLAY is the motor's own #btn-start, so the
                           click path and the SPACE key are unchanged. A game
                           that declares `web.modes` in its manifest gets one
                           more entry per extra mode under PLAY (section 1b).
    a bed over all of it   the same track the round plays, as its own quiet,
                           slower section of the file — CONFIG.music.menu
                           (section 1b). A game that names none keeps silent
                           menus, and nothing else about it changes.
    panels in that band    LEADERBOARD / OPTIONS / HELP swap the menu out
                           without leaving the intro: same title, same scene,
                           a back arrow to come back — and one or two of the
                           game's own painted objects around the card, which
                           the motor's Decor module places (shell.js).

  And what it adds to the ROUND — the two things a playable has no use for
  (section 5b): MENU and OPTIONS, in the bottom-right corner, where the menu's
  own entries are and where a thumb already is. The HUD stays the game's, all of
  it, and nothing about the round moves for them. Either control pauses the
  round — the clock is the loop's, so freezing the loop freezes it — and opens
  one card over the frozen world: the same options rows the menu shows, or the
  one question that throws a run away. ESCAPE is that pause on a keyboard.

  Every display size is measured rather than re-tuned, by the motor's own `Fit`
  (shell.js): the intro title, the end title and the end score are scaled down
  until they fit the frame, because a game's own face and a French string are
  both wider than what the motor's px were eyeballed against. This file only
  gives it the one measurement the web layout changes (section 6b).

  The type is the game's own too: `web.font` in the manifest names a family of
  assets/motor/font/ (all OFL), which the builder embeds in front of the SKIN with two
  tokens this file reads — `--web-font` and `--web-fw`, the weight to ask a
  single-weight face for.

  OPTIONS is real, not a placeholder: music, sound effects and score callouts
  are switches the motor now carries (Sound.setMuted, Music.setMuted,
  Pop.setEnabled), the language is FR/EN, and the leaderboard can be wiped.
  Everything is persisted through Store, which is first-party localStorage on
  the site — the reason the settings belong to this target and not to the
  playable (see docs/INDUSTRIALIZATION.md).

  An online leaderboard and progression are still packages/meta (phase 5); the
  best score shown here is the one the motor has always written on endRound.

  ES5-ish on purpose, like the motor: this runs in the same mobile WebViews.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  if (!W) return;                       // not a web build

  var CONFIG = W.CONFIG;

  /* THE SCREEN STAYS ON. A phone dims and locks after half a minute without
     a touch, and a round is often WATCHED — marbles rolling, a battle
     playing out — so the game held no lock and the screen went black under
     the player. The Screen Wake Lock API holds it while the page is visible;
     the browser drops it whenever the tab is hidden, so it is asked for
     again on the way back and on every touch (a browser may want a gesture).
     A player who walks away is not kept lit for ever: IDLE_MS without any
     touch or key lets it go, and the next touch takes it back. A browser
     without the API (Android's WebView among them: the app keeps its screen
     on natively, tools/publish/gen-native.mjs) or an iframe not allowed it
     simply keeps the old behaviour. */
  (function () {
    var nav = window.navigator, lock = null, asking = false, idle = 0;
    var IDLE_MS = 5 * 60 * 1000;
    if (!nav.wakeLock || !nav.wakeLock.request) return;
    function release() { if (lock) { try { lock.release(); } catch (e) {} lock = null; } }
    function hold() {
      clearTimeout(idle);
      idle = setTimeout(release, IDLE_MS);
      if (lock || asking || document.hidden) return;
      asking = true;
      nav.wakeLock.request("screen").then(function (l) {
        asking = false; lock = l;
        l.addEventListener("release", function () { if (lock === l) lock = null; });
      }, function () { asking = false; });
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) hold(); });
    window.addEventListener("pointerdown", hold, true);
    window.addEventListener("touchstart", hold, { capture: true, passive: true });
    window.addEventListener("keydown", hold, true);
    hold();
  })();

  /* The level layer, published by packages/webshell/levels.js — which the
     builder loads immediately before this file. It is inert for a game that
     declares no `web.levels` in its manifest, and `LV.active()` is then false
     everywhere below: that game's menu is exactly what it was. */
  var LV = window.__LEVELS__ || null;
  function levelled() { return !!(LV && LV.active()); }

  /* The village, published by packages/webshell/village.js — which the builder
     loads immediately AFTER this file, so it is read lazily rather than
     captured here. A game that declares no `web.village` never has one, and
     everything below falls back to what it did before. */
  function VG() { return window.__VILLAGE__ || null; }
  function villaged() { return !!VG(); }

  /* The barracks, published by packages/webshell/army.js, which the builder
     loads after this file for the same reason the village is — so it is read
     lazily too. A game that declares no `web.army` never has one, and its four
     doors are simply never built. */
  function AR() { return window.__ARMY__ || null; }
  function armied() { var a = AR(); return !!(a && a.active()); }
  /* The codex, published by packages/webshell/codex.js for a game that
     publishes `Game.codex` (games/pawko) — read lazily, like the barracks. */
  function CX() { return window.__CODEX__ || null; }
  function GD() { return window.__GUIDE__ || null; }
  function codexed() { var c = CX(); return !!(c && c.active()); }

  /* WHAT PLAY OPENS, IN ONE PLACE. Three answers and they are a chain, not a
     switch: a village is the place the player lives, a map is what a levelled
     game without one opens, and a round is what is left. The menu entry, the
     SPACE key and the way back from a score all ask this. */
  function front() {
    if (villaged()) { VG().open(); return; }
    if (levelled()) { LV.open(); return; }
    W.start();
  }
  /* THE ENTRY IS NAMED AFTER WHERE IT GOES, which is why it says LEVELS on a
     levelled game and PLAY everywhere else — and PLAY again where a village
     is what it opens: the map is one building of that place and naming the
     door after one room in it is worse than not naming it at all. */
  function frontLabel() {
    if (villaged()) return COPY.play;
    if (levelled()) return LV.text("levelsEntry");
    return COPY.play;
  }

  /* The view system — what a screen is, what a card is, and the stack both
     live in (packages/webshell/view.js). It is loaded first of the web layer
     and is never absent from a web build, so nothing below guards against it:
     the title screen, the map, the album, the shop, the ranking and the score
     are the six views, and options, help, leaving a round, a daily reward, an
     ad and a prize are the six cards. */
  var VW = window.__VIEW__;
  var MD = window.__MODAL__;

  /* The meta layer — what the player owns, and what brings them back
     (packages/webshell/meta.js, album.js, daily.js). Published the same way
     the map is, inert for a game with no `web.meta` block, and `metaed()` is
     then false everywhere below: that game's menu is exactly what it was. */
  var MT = window.__META__ || null;
  var AL = window.__ALBUM__ || null;
  var DL = window.__DAILY__ || null;
  function metaed() { return !!(MT && MT.active()); }

  /* ── 0. strings ───────────────────────────────────────────────────────── */

  /* Every string the web shell adds, in the languages it ships. The motor's
     own CONFIG.copy is left alone: a playable build still needs its store
     wording, and only what the web target adds is translated here. */
  var STRINGS = {
    en: {
      play: "Play", leaderboard: "Leaderboard", options: "Options", help: "Help",
      scoresTitle: "Leaderboard", optionsTitle: "Options", helpTitle: "How to play",
      best: "Best score", noScore: "No round played yet.",
      soonTitle: "Online rankings",
      soonScores: "Coming in a future update — your scores against players from all over the world.",
      rankRecords: "Records", rankLevels: "Levels", rankModes: "Modes",
      rankPlayer: "Level", rankXpAll: "{n} xp in all", rankXpNext: "{n} xp to level {l}",
      rankStars: "Stars", rankStickers: "Stickers", rankCleared: "Levels cleared",
      rankPieces: "Puzzle pieces", rankTower: "Tower height", rankTowerRec: "Record {h}",
      rankSum: "Total score", rankRounds: "{n} rounds played", rankRound: "1 round played",
      rankLevel: "Level", rankBest: "Best", rankTries: "Tries",
      rankTuto: "How to play", rankTutoSeen: "Read", rankTutoNew: "Not read yet",
      rankEndless: "Endless", rankEndlessLock: "★ {t} to unlock", rankEndlessOpen: "Unlocked",
      rankTop: "Your best level",
      music: "Music", sfx: "Sound effects", pops: "Score callouts", language: "Language",
      labels: "Name the buildings",
      wipeData: "Erase all game data",
      wipeAsk: "Tap again — progress, stickers and scores are lost",
      wipeDone: "Game data erased",
      close: "Close", again: "Play again", menu: "Menu",
      toMenu: "Back to the menu", toVillage: "Back to the village", resume: "Resume",
      leaveTitle: "Leave?",
      leaveNote: "The round ends here and its score is lost.",
      leaveVillage: "Village"
    },
    fr: {
      play: "Jouer", leaderboard: "Classement", options: "Options", help: "Aide",
      scoresTitle: "Classement", optionsTitle: "Options", helpTitle: "Comment jouer",
      best: "Meilleur score", noScore: "Aucune partie jouée.",
      soonTitle: "Classements en ligne",
      soonScores: "Prévus dans une prochaine mise à jour — tes scores face aux joueurs du monde entier.",
      rankRecords: "Records", rankLevels: "Stages", rankModes: "Modes",
      rankPlayer: "Niveau", rankXpAll: "{n} xp au total", rankXpNext: "Encore {n} xp",
      rankStars: "Étoiles", rankStickers: "Stickers", rankCleared: "Stages réussis",
      rankPieces: "Pièces de puzzle", rankTower: "Hauteur de la tour", rankTowerRec: "Record {h}",
      rankSum: "Score cumulé", rankRounds: "{n} parties jouées", rankRound: "1 partie jouée",
      rankLevel: "Stage", rankBest: "Record", rankTries: "Essais",
      rankTuto: "Comment jouer", rankTutoSeen: "Lu", rankTutoNew: "Pas encore lu",
      rankEndless: "Sans fin", rankEndlessLock: "★ {t} pour débloquer", rankEndlessOpen: "Débloqué",
      rankTop: "Ton meilleur stage",
      music: "Musique", sfx: "Effets sonores", pops: "Messages de score", language: "Langue",
      labels: "Noms des bâtiments",
      wipeData: "Effacer toutes les données du jeu",
      wipeAsk: "Touche encore — progression, stickers et scores seront perdus",
      wipeDone: "Données du jeu effacées",
      close: "Fermer", again: "Rejouer", menu: "Menu",
      toMenu: "Retour au menu", toVillage: "Retour au village", resume: "Reprendre",
      leaveTitle: "Quitter ?",
      leaveNote: "La partie s’arrête ici et son score est perdu.",
      leaveVillage: "Village"
    }
  };

  /* Which of them the screen SHOUTS. Every string above is written in normal
     case, like the rest of the repo; the ones listed here are set in capitals
     on their way out by the motor's `upper` (packages/engine), which also
     takes the accents off — "Débloqué" reads DEBLOQUE, never DÉBLOQUÉ. A
     game's own override of one of these keys is shouted with it, and so is a
     mode label, whose key the manifest spells `mode<Key>`. */
  var CAPS = {
    play: 1, leaderboard: 1, options: 1, help: 1,
    scoresTitle: 1, optionsTitle: 1, helpTitle: 1, best: 1,
    soonTitle: 1, rankPlayer: 1, rankStars: 1, rankStickers: 1, rankCleared: 1,
    rankPieces: 1, rankTower: 1,
    rankSum: 1, rankLevel: 1, rankBest: 1, rankTries: 1, rankTuto: 1, rankEndless: 1,
    again: 1, menu: 1, resume: 1, leaveTitle: 1, leaveVillage: 1
  };
  var up = W.upper;
  function shouted(key) { return CAPS[key] || key.indexOf("mode") === 0; }

  var LANG_KEY = "webLang";

  /* Which language, in order: the player's own choice in OPTIONS (persisted,
     so it survives a reload and wins over everything), then ?lang=fr in the
     URL — the site plays a game in an iframe and passes the page's own choice
     that way — then CONFIG.web.lang from the manifest, then the browser. An
     unknown code falls back to English rather than showing half a translation. */
  function pickLang() {
    var saved = W.Store.get(LANG_KEY, null);
    if (saved && STRINGS[saved]) return saved;
    var m = /[?&]lang=([A-Za-z-]{2,5})/.exec(location.search);
    var want = m ? m[1] : ((CONFIG.web && CONFIG.web.lang) || navigator.language || "en");
    want = String(want).toLowerCase().slice(0, 2);
    return STRINGS[want] ? want : "en";
  }

  /* The game has the last word through CONFIG.web.copy, which the web build
     fills from the manifest. Two shapes, both useful:
       copy: { play: "GO" }                 one wording, every language
       copy: { fr: { play: "GO" } }         one wording per language
     `tagline` is a string like any other here: it is what the Help panel
     shows, so a game translates its own one-liner with the same hook. */
  function resolveCopy(lang) {
    var out = {};
    function merge(src) {
      if (!src) return;
      for (var key in src) if (src.hasOwnProperty(key)) out[key] = src[key];
    }
    merge(STRINGS.en);                       // the complete set, always
    merge(STRINGS[lang]);
    var over = (CONFIG.web && CONFIG.web.copy) || {};
    merge(over[lang] && typeof over[lang] === "object" ? over[lang] : over);
    // a desk says "click" where a finger says "tap" (engine, Desk)
    for (var d in out) if (out.hasOwnProperty(d)) out[d] = W.Desk.words(out[d], lang);
    for (var k in out) if (out.hasOwnProperty(k) && shouted(k)) out[k] = up(out[k]);
    return out;
  }

  /* The game's own words, in the player's language: a dictionary keyed by the
     English string, written in the manifest under `web.copy.<lang>.strings`
     and handed to the motor, which applies it wherever it writes a word (see
     Lang in packages/engine). English is the source, so it has no dictionary
     and needs none. */
  function dictFor(lang) {
    var over = (CONFIG.web && CONFIG.web.copy) || {};
    var per = over[lang];
    var game = (per && typeof per === "object" && per.strings) || null;
    var motor = MOTOR_WORDS[lang];
    if (!motor) return game;
    var out = {}, k;
    for (k in motor) if (motor.hasOwnProperty(k)) out[k] = motor[k];
    if (game) for (k in game) if (game.hasOwnProperty(k)) out[k] = game[k];
    return out;
  }

  /* The few words the MOTOR writes on its own and no game declares: the
     names of the keys and the mouse actions of the how-to-play legend
     (packages/shell, Demo), the record beaten mid-round (Record), the
     discoveries the guide names (Notify.learn) and the name of a card's
     cross (Cross). They ride in the same dictionary as the game's,
     under it, so a game can still word one its own way. */
  var MOTOR_WORDS = {
    fr: { "Space": "Espace", "or": "ou", "Aim": "Viser", "Click": "Cliquer", "Hold": "Maintenir",
          "Drag": "Glisser", "Click, hold and release": "Cliquer, maintenir et relâcher",
          "New record": "Nouveau record", "Previous: {n}": "Précédent : {n}",
          "New: {title}": "Nouveau : {title}", "{n} pages to read in the guide": "{n} pages à lire dans le guide",
          "Close": "Fermer" }
  };

  /* Everything the motor wrote once and would otherwise keep in English: the
     six CONFIG.copy nodes and the two HUD pills. Callouts, the end screen and
     the rest are translated as they are written, so they need nothing. */
  function applyLang(lang) {
    W.Lang.set(lang, dictFor(lang));
    W.applyCopy();
    W.HUD.relabel();
  }

  var LANG = pickLang();
  var COPY = resolveCopy(LANG);

  /* ── 1. settings ──────────────────────────────────────────────────────── */

  /* Four switches and a language, in one Store key. All four default to ON —
     a player who never opens OPTIONS gets the game as designed — and the
     stored object is only ever read through these accessors so an old key
     missing a field cannot turn a feature off by accident.

     The fourth, `labels`, writes the role's word under every building of a
     VILLAGE: a player opening the place for the first time is told what each
     door is, and the one who knows it already turns the words off. It is
     stored as `names` and not as `labels` because the old key held a `labels:
     false` written for EVERY player who ever touched another switch (the whole
     object is saved at once), back when the words defaulted off — reading it
     would hide them from players who never asked. */
  var Settings = (function () {
    var KEY = "webSettings";
    var saved = W.Store.get(KEY, null) || {};
    var val = {
      music: saved.music !== false,
      sfx:   saved.sfx   !== false,
      pops:  saved.pops  !== false,
      labels: saved.names !== false
    };
    /* The motor holds the truth: these three calls are the whole integration,
       and they are no-ops on a playable because nothing there ever calls them.
       The fourth is the village's, and only a game that has one is listening. */
    function apply() {
      /* Armed before the switch, never after: a bed turned back ON from the
         menu has to come back on the menus' own section (section 1b) rather
         than on whatever the last round played. From the pause card the state
         is "playing" and the round's section is the one already armed. */
      if (menuBed() && W.state() === "intro") W.Music.arm(menuBed());
      W.Sound.setMuted(!val.sfx);
      W.Music.setMuted(!val.music);
      W.Pop.setEnabled(val.pops);
      if (window.__VILLAGE__) window.__VILLAGE__.setLabels(val.labels);
    }
    function set(key, on) {
      val[key] = !!on;
      W.Store.set(KEY, { music: val.music, sfx: val.sfx, pops: val.pops,
                         names: val.labels });
      apply();
    }
    return { get: function (k) { return val[k]; }, set: set, apply: apply };
  })();

  /* ── 1b. the bed over the menus ───────────────────────────────────────── */

  /* A playable's music starts with the round: there is nothing in front of it
     but an ad's title card. A finished game has a menu, a map, three panels
     and a pause card in front of that round, and silence over all of them
     reads as a build with its audio broken.

     So the menus get a bed of their own, and it is the SAME FILE the round
     plays — one quiet, slower window of it, which the game names in
     CONFIG.music.menu and the motor plays as a section (see Music.play in
     packages/engine/engine.js):

       music: { volume: 0.11, fade: 1.8,
                menu: { from: 0, length: 40, rate: 0.85, gain: 0.5 } }

     A game that declares no `menu` section keeps exactly what it had: this
     whole part is inert, and its menus stay silent.

     Nothing may play before a gesture — a context created on load is suspended
     and resume() is refused until the player touches something — so the bed is
     armed on the first pointer or key on the page, and then follows the
     screens. */
  var bedOut = false;                      // the first gesture has happened

  /* THE MENUS ARE QUIET, whatever the game asked for. A menu bed is music
     under a place the player is reading — the village, the map, a sheet, a
     card — and it has to stay out of the way: the house level is 0.055 of
     full scale (`volume` x the section's `gain`), where seventeen games sit
     already, and a game that asks for more (chainring's 1.1 over a loud 0.2
     round, 0.22 in all) is brought down to it here rather than tuned one
     manifest at a time. The round's own bed is untouched: that one is the
     game. Resolved once, so Music.play sees the same section every time. */
  var MENU_LEVEL = 0.055;
  var quietBed = null;
  function menuBed() {
    var m = CONFIG.music || {}, sec = m.menu;
    if (!sec) return null;
    if (!quietBed) {
      quietBed = {};
      for (var k in sec) if (sec.hasOwnProperty(k)) quietBed[k] = sec[k];
      var gain = sec.gain == null ? 1 : sec.gain;
      var vol = m.volume > 0 ? m.volume : 1;
      quietBed.gain = Math.min(gain, MENU_LEVEL / vol);
    }
    return quietBed;
  }

  /* Back to the menu's own section. Starts the bed when nothing is playing
     yet, crossfades when the round's section is; asking twice for the same
     section is a no-op, so every arrival on the menu can call it. */
  function toMenuBed() {
    var sec = menuBed();
    if (!sec || !bedOut) return;
    W.Music.play(sec);
    W.Music.unduck();
  }

  function letBedOut() {
    if (bedOut || !menuBed()) return;
    bedOut = true;
    W.Sound.unlock();                      // we are inside the gesture: iOS is happy
    if (W.state() === "intro") toMenuBed();
  }

  function bindBed() {
    if (!menuBed()) return;
    var go = function () {
      letBedOut();
      window.removeEventListener("pointerdown", go, true);
      window.removeEventListener("keydown", go, true);
    };
    window.addEventListener("pointerdown", go, true);
    window.addEventListener("keydown", go, true);
  }

  /* ── 1b. game modes ───────────────────────────────────────────────────── */

  /* Most games have one mode and never touch any of this. A game that has
     several lists them in its manifest, in the order the menu shows them:

       "web": { "modes": ["eclipse", "classic"] }        // none ships two today

     The FIRST is the default — it is what PLAY starts, and what the menu goes
     back to on every return from a round — and each of the others gets an
     entry of its own right under PLAY, labelled from `web.copy` under
     `mode<Key>` ("modeClassic") and falling back to the key in caps.

     The contract with the game is one field: the web shell writes the chosen
     key to CONFIG.mode before the round starts, and the game reads it when it
     resets (`games/radiam` picks its eclipse there). The motor knows nothing
     about modes, and a game with no `web.modes` never sees the field at all. */
  var MODES = (CONFIG.web && CONFIG.web.modes) || [];

  function modeCopyKey(name) {
    return "mode" + name.charAt(0).toUpperCase() + name.slice(1);
  }

  /* PLAY, the SPACE key and PLAY AGAIN all start whatever is armed, so the
     default is armed on arrival at the menu rather than on a click: there is
     then no path that can launch a mode the player did not pick. */
  function armMode(name) { if (MODES.length) CONFIG.mode = name; }

  /* ── 2. dom helpers ───────────────────────────────────────────────────── */

  function $(id) { return document.getElementById(id); }
  function frame() { return $("frame"); }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* Pictograms from the shared assets/motor/lucide/ pack, inlined as SVG rather than
     drawn through Icon (which is canvas-only). Stroked with currentColor, so a
     row's colour is the only thing that dresses them. */
  var ICON = {
    /* the ranking's MODES tab, under the painted medal (CONFIG.shellArt) —
       this stroke is its fallback (assets/motor/lucide/medal.svg) */
    medal: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/>',
    back:  '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    next:  '<path d="m12 5 7 7-7 7"/><path d="M5 12h14"/>',
    music: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    sfx:   '<path d="M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z"/>',
    pops:  '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    lang:  '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    reset: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    home:  '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    menu:  '<path d="M4 12h16"/><path d="M4 18h16"/><path d="M4 6h16"/>',
    map:   '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    help:  '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    tag:   '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    gear:  '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',

    /* The meta layer's six. Same pack, same stroke: the album, the machine and
       the shop are screens of this shell and not a product of their own, so
       they are drawn with the pictograms the menu already uses. */
    coin:   '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2"/><path d="M13 11v2"/><path d="M13 17v2"/>',
    /* The super ticket is a PAINTED piece and nothing else — a rainbow one
       where the ordinary ticket is blue (CONFIG.shellArt.ticketSuper). This
       entry is only what a build with no artwork falls back to, and it falls
       back to the same stroke: two tickets told apart by a colour cannot be
       told apart by a line, and the shop card names both. */
    ticketSuper: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2"/><path d="M13 11v2"/><path d="M13 17v2"/>',
    sticker:'<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/><path d="M8 13h.01"/><path d="M16 13h.01"/><path d="M9 17s1 1 3 1 3-1 3-1"/>',
    store:  '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
    gift:   '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    xp:     '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    flame:  '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    play:   '<polygon points="6 3 20 12 6 21 6 3"/>',
    check:  '<path d="M20 6 9 17l-5-5"/>',
    lock:   '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    /* the album's gallery (album.js, section 5b): its tab, and the pieces it
       is counted in */
    image:  '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    /* the album's TOWER tab (assets/motor/lucide/layers.svg) */
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    puzzle: '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/>',
    /* the album's viewer (album.js, section 5c): the mark on a frame that opens */
    expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
    zoomOut: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/><path d="M8 11h6"/>',
    zoomIn: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/><path d="M8 11h6"/><path d="M11 8v6"/>',
    /* the guide's two (packages/webshell/guide.js): the book the Help card
       opens, and its contents */
    book:   '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    list:   '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    /* and its previous / next: drawn, so they sit in the middle of their
       button whatever the game's face does with a text glyph's baseline */
    chevronLeft:  '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    /* the ranking's own three: the podium's cup (the painted trophy where
       the build has one), the crown on the player's best level, and the
       rocket of a feature on its way */
    trophy: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
    rocket: '<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09"/><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"/>',
    crown:  '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
    star:   '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',

    /* THE BARRACKS' OWN FOUR (packages/webshell/army.js). Same pack and the
       same stroke as the rest of them: a roster, an infirmary, a prison and a
       recruiting tent are screens of this shell, not a product of their own. */
    deck:   '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    heal:   '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    clock:  '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
    recruit:'<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>',
    /* an officer's FILE — the card turned over to read who it is */
    file:   '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
    /* the camp's MISSIONS: where a squad goes, the odds it comes back, and
       what a failure costs */
    compass:'<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    /* the cards' CAMP tab — everyone the camp holds — and the kitchen post */
    users:  '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    cook:   '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    /* the band's fold (meta.js, section 11b): what a game adds to the
       wallet, behind one chip */
    sword:  '<path d="m11 19-6-6"/><path d="m5 21-2-2"/><path d="m8 16-4 4"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/>',
    skull:  '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
    /* the barracks' register: a card handed over in a surrender */
    flag:   '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    /* the barracks' defense: the button that arms it, and the arrows under
       the grid that say which side a raid comes from */
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'
  };

  /* THE PAINTED INSTRUMENT, when the build carries one. A game with a
     `web.meta` block ships the shell's own artwork as CONFIG.shellArt (see
     tools/build/build.mjs), and four of those pieces are named after the
     pictograms above — `coin`, `xp`, `star`, `ticket`. Where the art exists it
     is drawn instead of the stroke, in the same box, so every width/height
     rule in the three stylesheets still aims at it.

     It is ONE swap, here, and not a call site each: the wallet, the shop, the
     album, the daily road and the level map all ask for their pictogram
     through this function, so they all turn painted together and a build with
     no artwork — a playable, a game with no wallet — keeps the stroke without
     a branch anywhere else.

     `art-i` is what the stylesheets hang the painted case off, because an
     <img> takes no `currentColor`: a row that USED to dress its pictogram by
     colour now has one that carries its own. */
  function icon(name, cls) {
    var art = CONFIG.shellArt && CONFIG.shellArt[name];
    if (art) {
      return '<img class="' + (cls || "ico") + ' art-i" src="' + art +
             '" alt="" aria-hidden="true">';
    }
    return '<svg class="' + (cls || "ico") + '" viewBox="0 0 24 24" fill="none" ' +
           'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
           'stroke-linejoin="round" aria-hidden="true">' + ICON[name] + "</svg>";
  }

  /* A BUTTON'S PICTOGRAM IS PAINTED, where the build carries it. Fourteen of
     the pictograms above have a painted twin made to sit on a button — one
     cream enamel, whatever the button's colour (lab/mobile-button.html,
     icons: white; published to assets/image/shell/btn-<name>.webp by
     tools/lab/button-art.mjs, so CONFIG.shellArt.btn<Name>). It is asked for
     by the BUTTON, not swapped inside icon(): the same check drawn in a list
     row, a lock on a tile or a book inside a sentence stays the stroke, which
     takes its row's colour. A pictogram with no painted twin — a chevron, a
     list — stays the stroke on a button too. `btn-art` is what motor.css
     sizes it by: it stands bigger than the stroke it replaces. */
  function bicon(name, cls) {
    var art = CONFIG.shellArt && CONFIG.shellArt["btn" + name.charAt(0).toUpperCase() + name.slice(1)];
    if (!art) return icon(name, cls);
    return '<img class="' + (cls || "ico") + ' btn-art" src="' + art +
           '" alt="" aria-hidden="true" draggable="false">';
  }

  /* The pieces no pictogram is named after — a bag of coins, a starburst, a
     trophy. A screen asks for one of these when the stroke it would replace
     never existed: "an amount of money" is not the coin icon twice, and the
     board a player finished is not a star. Null when the build has no artwork,
     and every caller has something to fall back to. */
  function artImg(role, cls) {
    var src = CONFIG.shellArt && CONFIG.shellArt[role];
    if (!src) return null;
    return '<img class="' + (cls || "ico") + ' art-i" src="' + src +
           '" alt="" aria-hidden="true">';
  }

  /* Drop every listener a node carries by replacing it with its own clone.
     The shell looks its buttons up by id on each use, so the swap is invisible
     to it — and it is the only way to unhook Ad.openStore without the motor
     growing a web-only branch. */
  function unbind(id) {
    var old = $(id), fresh = old.cloneNode(true);
    old.parentNode.replaceChild(fresh, old);
    return fresh;
  }

  /* ── 3. the background ────────────────────────────────────────────────── */

  /* The menu is dressed with the game's own backdrop, in that order:

       0. the painted screen the MOTOR already put there. `assets/image/embed/<slug>-
          background-phone.webp` reaches every target through CONFIG.art, and
          the shell inserts it as `.screen-art` on the intro and the end screen
          (see packages/shell/shell.js, Art.dress). When it is there the menu
          has nothing to do: menu.css drops the layer's own scrim in favour of
          the one below, which is cut for this layout — a band under the title,
          a band under the menu, a gradient down the right edge — and re-anchors
          it under this file's stack. That is the case for all thirteen games;
       1. otherwise a picture the game embeds itself — `ASSETS.images.bg` (or
          `bg1`), the backdrop it draws behind its own world;
       2. otherwise the game view's own CSS background — the radial gradient the
          SKIN sets on `html, body` — read off the page and re-applied to the
          frame, which anchors it to the 720x1280 design space instead of to
          the window.

     Nothing of the world itself is drawn: no entity, no `Game.reset()`, so a
     menu cannot depend on what a game does outside a round. */
  function dressBackground() {
    var box = $("web-bg");
    if (!box) return;
    /* The motor's own painted layer wins, and it is already in the DOM: the
       bootstrap's DOMContentLoaded handler runs before this file's. */
    if ($("screen-intro").querySelector(".screen-art")) {
      box.parentNode.removeChild(box);
      return;
    }
    var images = (W.ASSETS && W.ASSETS.images) || {};
    var src = images.bg || images.bg1 || null;
    if (src) {
      box.style.backgroundImage = "url(" + src + ")";
      return;
    }
    /* No picture: take the gradient the game paints the page with. Reading it
       back off the body is what keeps this one line per game instead of a
       table the SKINs would have to stay in sync with. */
    var cs = window.getComputedStyle(document.body);
    if (cs.backgroundImage && cs.backgroundImage !== "none") box.style.backgroundImage = cs.backgroundImage;
    box.style.backgroundColor = cs.backgroundColor;
    box.className = "flat";                 // a gradient is not cover-fitted
    /* A gradient is already dark and even, so the scrim that a painted
       backdrop needs would only flatten it: the intro says so in a class. */
    $("screen-intro").classList.add("web-flat");
  }

  /* ── 4. the intro: head, menu, panel band ─────────────────────────────── */

  /* THE TITLE SCREEN IS A SPLASH WHERE THERE IS A VILLAGE. A hub already shows
     every door as a building standing on a painted scene, so the stacked menu
     in front of it was the same list twice — read once, at speed, by a player
     on their way somewhere else. What is left of the title screen is the one
     thing it was always for: the logotype on the game's own scene, the studio
     signature in the corner, and two seconds of it.

     The menu's nodes are still BUILT — hidden, never removed. `#btn-start` is
     the motor's own node and every binding this shell has ever put on it
     (startGame, the SPACE key, Sound.unlock()'s gesture) rides on it being
     where the motor put it, and a language change is still a loop over the
     entries it wrote. Nothing but the display changes.

     A game with no village keeps the menu it has: it has nowhere else to put
     the doors, and the daily road it carries is a line of that menu. */
  function splash() { return villaged(); }

  /* ...AND THERE IS NO TITLE SCREEN AT ALL WHERE THE HOME WEARS THE LOGOTYPE.
     A front whose home already carries the game's title (docs/FRONTS.md,
     `__FRONT__.splash === false` — the casual front's menu does) made the
     splash the same picture twice, two seconds apart: the title screen is
     then never shown, the home opens the moment the motor has finished
     loading, and every later arrival on `intro` with nothing standing on it
     opens the home again rather than a screen nobody was ever shown. The
     intro's nodes are still built, for the reasons above — they are cloaked
     (`web-direct`, menu.css), and ESCAPE stops on the home instead of peeling
     it off (View.root). Read lazily: the front is loaded after this file. */
  function direct() {
    var f = window.__FRONT__ || null;
    return villaged() && !!f && f.splash === false;
  }

  /* How long the front door stands open. Two seconds is a look at the
     logotype, not a wait: the village is where the session actually starts. */
  var SPLASH_MS = 2000;

  /* THE TWO SECONDS THEMSELVES. They are armed on the FIRST arrival on the
     title screen — which is when the motor has finished preloading, not when
     this file mounted — and never again: every later return to `intro` comes
     out of a round and lands on the village that is still standing under it
     (View.floor leaves the title screen alone, packages/webshell/view.js).

     A player quicker than the timer is left where they went: SPACE already
     opens the village from here, and the guard is the same three questions the
     key asks — still on the title screen, no view open, no card open. */
  var splashArmed = false;

  function armSplash() {
    if (direct()) { openDirect(); return; }
    if (!splash() || splashArmed) return;
    splashArmed = true;
    setTimeout(function () {
      if (W.state() !== "intro" || VW.depth() || MD.any()) return;
      front();
    }, SPLASH_MS);
  }

  /* No title screen (`direct`, above): the home, at once. Out of the state
     hook's own turn — at boot the front has not mounted its view yet when
     this file does, and on a way back from a round whoever asked for `intro`
     usually opens the home itself on the next line, which the guard reads. */
  function openDirect() {
    setTimeout(function () {
      if (W.state() !== "intro" || VW.depth() || MD.any()) return;
      front();
    }, 0);
  }

  /* ── 4c. the first launch ─────────────────────────────────────────────── */

  /* A PLAYER WHO HAS NEVER PLAYED IS DROPPED INTO THE GAME. The title screen,
     the village and the map are places to come BACK to: on the very first
     launch they are three screens of doors in front of a player who does not
     know yet what any of them leads to. So the first arrival skips all three
     and starts level 1 — a free round on a game with no levels — the round's
     entrance plays as it always does, and once it has landed the Help card
     opens over the frozen round: the game's sentence and the hand acting the
     gesture out, read over the very board it is about. The tap that closes it
     is the one that starts playing, and the score screen leads home like any
     other round's. A game that declares `Game.coach` gets no card: its first
     gestures are acted ON the board, the world dimmed around them, until the
     player does them (`coachFirst`, below).

     "First" is the climb's own answer where there is one — no level ever
     played and the lesson never opened (levels.js, `fresh`) — and a key of
     this file's otherwise. Opening the card is what marks it: a player who
     reloads after it has come back through the front door, one who leaves
     before it ever opened was never shown it and is dropped in again. The
     erase row of OPTIONS wipes both, so the launch after it is a first one.

     The title screen is never seen, not even for the frame between its
     arrival and the round's start: `web-first` hides it until the round has
     left (menu.css).

     `?first=0` turns it off for one load without touching the save: every
     tool that drives a build on an empty storage — the views test, the events
     bench, the screenshot batch — wants the screen it was written against. */
  var FIRST_KEY = "help:" + (CONFIG.slug || "game");
  var FIRST_HELP_MS = 600;     // the HUD's drop after the landing (motor.css, enter-go)
  var firstRun = false;        // decided once, on mount
  var firstOut = false;        // ...and its round has been started

  function firstLaunch() {
    try { if (/[?&#]first=0\b/.test(location.search + location.hash)) return false; } catch (e) {}
    if (levelled()) return LV.fresh();
    return !W.Store.get(FIRST_KEY);
  }

  function markFirst() {
    if (levelled()) LV.helpSeen();
    else W.Store.set(FIRST_KEY, 1);
  }

  /* Out of the state hook's own turn: starting a round from inside it would
     run the hooks registered after this one with "intro" once the state is
     already "playing". The title screen is hidden meanwhile, so the frame in
     between shows the loading screen fading out and nothing else. */
  function launchFirst() {
    firstRun = false;
    splashArmed = true;          // the front door was never shown: nothing to time
    setTimeout(function () {
      firstOut = true;
      if (W.state() !== "intro" || VW.depth() || MD.any()) { uncloak(); return; }
      if (levelled()) LV.play(1); else W.start();
      unlockOnGesture();
      if (coachFirst()) return;
      if (!W.Enter.later(helpOverRound)) helpOverRound();
    }, 0);
  }

  /* A game that declares its first gestures (`Game.coach`, shell.js Coach)
     is coached on the board instead: no card, the hand acting the gesture
     where it is played until the player does it. The Help card is still one
     tap away, on the foot bar. The hand showing is what marks the launch,
     as the card opening does. */
  function coachFirst() {
    var steps = W.Coach && W.Game.coach ? W.Game.coach() : null;
    return !!(steps && W.Coach.start(steps, { shown: markFirst }));
  }

  /* The landing, then the HUD's own drop, then the card — over a round that
     is still the one this launch started. */
  function helpOverRound() {
    setTimeout(function () {
      if (W.state() !== "playing" || (W.ending && W.ending()) || MD.any()) return;
      markFirst();
      openHelp();
    }, FIRST_HELP_MS);
  }

  /* This round started without a gesture, so the audio context it made is
     suspended (the browser refuses one before a touch). The first touch — the
     one that closes the card — is where it may run, and iOS wants it unlocked
     inside that very event. */
  function unlockOnGesture() {
    var go = function () {
      W.Sound.unlock();
      window.removeEventListener("pointerdown", go, true);
      window.removeEventListener("keydown", go, true);
    };
    window.addEventListener("pointerdown", go, true);
    window.addEventListener("keydown", go, true);
  }

  function uncloak() { $("screen-intro").classList.remove("web-first"); }

  var view, menu;
  var items = [];              // the menu entries, so a language change is a loop
  var demoHome;                // where the motor's demo stage sleeps

  /* ---- the face on the front door ----------------------------------------
     THE THREE CHARACTERS ARE THE ONE PIECE OF A GAME'S ARTWORK THE TITLE
     SCREEN NEVER SHOWED. They were painted for the end screen, where the star
     count picks which of them the player gets — and that verdict is the whole
     reason there are three. A title screen has no round behind it to judge, so
     it has no verdict either: the face is picked AT RANDOM between the happy
     and the neutral one, once per load.

     Random and not "the happy one" on purpose. A splash is two seconds long
     and a player opens the game hundreds of times; one fixed picture becomes
     part of the logotype and stops being looked at, where two that take turns
     keep the front door a place with somebody in it. The sad face stays the
     end screen's: it is the verdict on a lost round, and a door that greets a
     player with it reads as a reproach for something they have not done yet.

     It is read through the motor's own `Art`, so a game with no painted
     character puts nothing on the screen and the title is exactly what it was
     (the template, and any game whose artwork has not landed). */
  var FACES = ["characterHappy", "characterNeutral"];

  function faceNode() {
    if (!W.Art) return null;
    var pool = [], i, src;
    for (i = 0; i < FACES.length; i++) {
      src = W.Art.src(FACES[i]);
      if (src) pool.push(src);
    }
    if (!pool.length) return null;
    var img = document.createElement("img");
    img.id = "web-char";
    img.alt = "";
    img.draggable = false;
    img.src = pool[Math.floor(Math.random() * pool.length)];
    return img;
  }

  function buildIntro() {
    var intro = $("screen-intro");

    var bg = el("div"); bg.id = "web-bg";
    intro.appendChild(bg);

    /* Straight after the backdrop and before everything else: the intro paints
       its children in document order, so the logotype, the menu and the studio
       signature all land ON the face rather than under it — the same rule the
       end screen's character is placed by (packages/shell/shell.js). */
    var face = faceNode();
    if (face) intro.appendChild(face);

    /* The title keeps its own node — and therefore its SKIN — and gains a
       wrapper the stylesheet breathes. The icon rides along when a game has
       one; the motor already hid it when it does not. */
    var head = el("div"); head.id = "web-head";
    var wrap = el("div"); wrap.id = "web-title-wrap";
    wrap.appendChild($("app-icon"));
    wrap.appendChild($("intro-title"));
    head.appendChild(wrap);
    intro.appendChild(head);

    /* Where the demo stage lives while Help is closed: hidden, still inside
       the intro, so nothing has to remember its markup. */
    demoHome = el("div"); demoHome.id = "web-demo-home"; demoHome.hidden = true;
    intro.appendChild(demoHome);
    parkDemo();

    view = el("div"); view.id = "web-view";
    view.appendChild(buildMenu());
    intro.appendChild(view);

    /* The scrim is cut for a menu down the right edge, and there is none here:
       the class is what drops that band, so the scene keeps its own right
       half under a title and a signature (menu.css). */
    if (splash()) intro.classList.add("web-splash");
  }

  function buildMenu() {
    menu = el("nav"); menu.id = "web-menu";
    /* Hidden rather than absent: see splash() above — the nodes below are what
       the rest of this file, and the village, are written against. */
    menu.hidden = splash();

    /* PLAY is the motor's node, restyled: keeping it is what keeps startGame,
       the SPACE key and Sound.unlock()'s user gesture exactly as they were.

       A game with levels puts the MAP between the menu and the round instead
       (docs/LEVELS.md), so the motor's own listener comes off and the map's
       PLAY button becomes the click that starts a round — still one click, so
       the audio unlock still happens inside the gesture that asked for it. */
    var takeover = levelled() || villaged();
    var start = takeover ? unbind("btn-start") : $("btn-start");
    start.className = "web-item";
    start.textContent = frontLabel();
    if (takeover) start.addEventListener("click", front);
    items.push({ node: start, key: "play", lv: (!villaged() && levelled()) ? "levelsEntry" : null });
    menu.appendChild(start);

    /* The extra modes, one entry each, under PLAY: they arm their own key and
       then take the very same start path, so the audio unlock still happens
       inside the click that asked for a round. */
    MODES.slice(1).forEach(function (name) {
      var key = modeCopyKey(name);
      var b = el("button", "web-item web-mode", COPY[key] || up(name));
      b.addEventListener("click", function () {
        armMode(name);
        if (levelled()) LV.clear();      // a mode entry is a free run, not a level
        W.start();
      });
      items.push({ node: b, key: key, alt: up(name) });
      menu.appendChild(b);
    });

    /* The collection, under PLAY and above the rest: it is a place the player
       GOES, like the map, where the three below are panels that open over the
       menu. A game with no `web.meta` does not have it.

       THE SHOP IS NOT A TITLE ENTRY. It is a till, not a destination: it is
       opened from the coins the player is looking at — the map's wallet chip —
       and from the album, where a missing sticker is the reason to want a
       ticket. A sixth line on the title screen selling something is the one
       shape thirteen games in one voice should not take. */
    /* THE DAILY ROAD, between the map and the collection. It is a line of this
       menu and not a banner over the title: the title screen's top half is the
       game's logotype and the scene behind it, and a strip parked there was a
       second thing competing with the one thing that sells the game. Down
       here it reads as what it is — a place to go, like the two lines it sits
       between — and it is within a thumb's reach of them. */
    /* ...AND NOT ON A SPLASH. A village has a BUILDING for the daily gift, so
       the strip would be the road drawn twice, on a screen nobody stays on for
       two seconds. daily.js needs no node on screen for the door to pay out
       (DL.openToday), so it is simply never asked for one. */
    if (metaed() && DL && DL.active() && !splash()) {
      var road = DL.node();
      if (road) menu.appendChild(road);
    }

    if (metaed()) {
      var b = el("button", "web-item web-meta", MT.text("stickersEntry"));
      b.addEventListener("click", function () { AL.open(); });
      items.push({ node: b, mt: "stickersEntry" });
      menu.appendChild(b);
    }

    /* THE RANKING IS A PLACE, THE OTHER TWO ARE CARDS. It was three panels of
       this same band before, which made "where the player stands" the same
       kind of thing as a volume switch. It is not: it is a screen with a
       header, like the map and the album, and it is the only one of the three
       that has anything to show. Options and help open over whatever is on
       screen — here, and from the corner of every other surface. */
    [["rank", "leaderboard", function () { VW.go("ranking"); }],
     ["options", "options", function () { openOptions(true); }],
     ["help", "help", openHelp]]
      .forEach(function (entry) {
        var b = el("button", "web-item", COPY[entry[1]]);
        b.addEventListener("click", entry[2]);
        items.push({ node: b, key: entry[1] });
        menu.appendChild(b);
      });
    return menu;
  }

  /* ── 4b. the card every modal of this shell is drawn on ──────────────── */

  /* ONE SHAPE. Options, help and the question that throws a round away were
     three different things in two files — two panels swapped into the title
     band and a card over the frozen world — and they are one thing now: a
     head with a back arrow and a title, a body of rows, and the view system's
     own modal under both (packages/webshell/view.js).

     The body keeps `web-pbody` so every row, switch and segment already
     written against it still lands, and `plain` drops the card-inside-a-card
     the panel version needed when it stood on the scene rather than on a
     modal of its own. */
  function cardPanel(body, fill) {
    /* NO HEAD: the title is the card's own slot, and the way out is the
       card's own cross on its top-right corner (packages/webshell/view.js,
       `way`). */
    var rows = el("div", "web-pbody plain");
    fill(rows);
    body.appendChild(rows);
  }

  /* What is open, and how to build it again: a language change rewrites the
     screen instead of reloading it, and a card is part of the screen. */
  var openCard = null;

  /* A card that opens OVER A ROUND pauses it, and a card that opens anywhere
     else does not — same card either way, which is the point. The pause is the
     modal's own (view.js, section 1b), as it is for every card of the shell. */
  function panelModal(kind, title, fill, again, foot) {
    var h = MD.open({
      kind: "web-card " + kind,
      title: title,
      /* Put away by its cross and by the veil around it, like every card
         that carries no tap line (view.js, `way`); the key closes it too. */
      dismiss: true, esc: true,
      fill: function (body, close, handle) {
        cardPanel(body, fill);
        var card = handle.card;
        /* One of the game's own painted objects beside the card. A card is the
           plainest thing this shell draws — a list of rows — and the scene
           behind it is pushed back by the scrim precisely where the card is,
           so this is where a picture is worth the most. NEVER top-right:
           that corner is the cross's on every card (motor.css, CARD), and a
           piece there is a picture over the way out. */
        /* The leave card's left edge is a column of buttons from the note
           down, so its piece keeps to the right, at the foot. */
        W.Decor.dress(card, {
          count: 1, spots: kind === "leave" ? ["br"] : ["tl", "l", "bl"],
          size: 140, opacity: 0.45, front: 0.4
        });
      },
      /* The demo stage is the MOTOR's node, borrowed rather than copied, and it
         has to be handed back while the card is still in the document — a
         detached node is one `getElementById` cannot find, and the stage would
         be lost for the rest of the session. */
      onHide: function () { if (kind.indexOf("help") >= 0) parkDemo(); },
      onClose: function () {
        if (openCard === h) openCard = null;
        W.Decor.clear(h.card);
      }
    });
    /* THE FOOT IS THE MODAL'S, NOT THE CARD'S: a node pinned to the bottom of
       the frame, under the card and apart from it (menu.css, `.web-pfoot`). */
    if (foot) {
      var f = el("div", "web-pfoot");
      f.appendChild(foot);
      h.box.appendChild(f);
    }
    h.again = again;
    openCard = h;
    return h;
  }

  /* THE WIPE STANDS OUTSIDE THE CARD, at the bottom of the frame. Inside it,
     the one DESTRUCTIVE control read as one more row of a list of settings —
     a switch the thumb was already running down. Out of the card it is a
     separate decision, reached on purpose, and the card is only settings.
     Only where it belongs: erasing the whole save mid-round is not an option
     a player is looking for over a paused round. */
  function openOptions(withReset) {
    return panelModal("options", COPY.optionsTitle, fillOptions,
      function () { openOptions(withReset); },
      withReset ? resetButton() : null);
  }

  /* HELP OVER A ROOM THE GUIDE EXPLAINS IS THAT ROOM'S PAGE. A player asking
     for help on the barracks' infirmary is asking about the infirmary, not
     about how a battle is played: where the guide names a page for the room
     on top (packages/webshell/guide.js, `here`), help opens the guide on it,
     and its contents button is one tap from everything else. */
  function openHelp() {
    var here = GD() && GD().current();
    if (here) return GD().open(here);
    return panelModal("help", COPY.helpTitle, fillHelp, openHelp);
  }

  /* ── 5. the three panels ──────────────────────────────────────────────── */

  /* The demo stage is the motor's node, moved rather than copied: a SKIN
     re-dresses `.demo-*` by id-free selectors, so the game's own artwork
     follows it into Help with no extra rule. */
  function parkDemo() {
    var demo = $("intro-demo");
    if (demo && demoHome) demoHome.appendChild(demo);
  }

  /* A labelled row with a control on the right: every option is one of these,
     so adding one is a line rather than a layout. */
  function row(box, iconName, label, control) {
    var r = el("div", "web-row", icon(iconName));
    r.appendChild(el("span", "lbl", label));
    r.appendChild(control);
    box.appendChild(r);
    return r;
  }

  function toggle(key) {
    var b = el("button", "btn-switch");
    b.setAttribute("aria-pressed", Settings.get(key) ? "true" : "false");
    b.addEventListener("click", function () {
      var on = !Settings.get(key);
      Settings.set(key, on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      // Turning the effects back on says so out loud — the switch is audible.
      if (on && key === "sfx") W.Sound.ui("tap", 0.5, 1.1);
    });
    return b;
  }

  function langPair() {
    var seg = el("div", "web-seg");
    ["fr", "en"].forEach(function (code) {
      /* the language on screen is the lit one, the other is the plate */
      var c = el("button", "btn btn-sm" + (code === LANG ? "" : " btn-plate"), up(code));
      c.setAttribute("aria-pressed", code === LANG ? "true" : "false");
      c.addEventListener("click", function () { setLang(code); });
      seg.appendChild(c);
    });
    return seg;
  }

  /* The only destructive button in the game, so it asks twice and forgets the
     question after a few seconds rather than staying armed. */
  function resetButton() {
    /* IT ERASES EVERYTHING THE PLAYER HAS, and it is one wording whatever the
       game declares: a player asking to erase their data means all of it —
       the best score, the thirty levels of stars, the wallet, the collection
       and the daily road — and a button that wiped a climb while quietly
       keeping a purse would be the one place in the shell where "erase" meant
       "some of it". The switches above are settings, not data, so the music,
       the callouts and the language survive. */
    var LBL = COPY.wipeData;
    var ASK = COPY.wipeAsk;
    var DONE = COPY.wipeDone;

    var b = el("button", "btn btn-danger btn-sm web-danger", bicon("reset") + '<span class="txt"></span>');
    var txt = b.querySelector(".txt");
    var armed = 0, timer = null;
    txt.textContent = LBL;
    function rest() {
      armed = 0; b.classList.remove("btn-shiny"); txt.textContent = LBL;
    }
    b.addEventListener("click", function () {
      if (!armed) {
        armed = 1; b.classList.add("btn-shiny"); txt.textContent = ASK;
        clearTimeout(timer);
        timer = setTimeout(rest, 4000);
        return;
      }
      clearTimeout(timer);
      W.Store.set("bestScore", 0);
      W.Store.del(FIRST_KEY);
      if (levelled()) LV.wipe();
      if (metaed()) MT.wipe();
      if (W.Game && W.Game.wipe) W.Game.wipe();   // what the game keeps itself (gearball's card collection)
      if (W.Notify.unlearn) W.Notify.unlearn();   // the mechanics already named (Notify.learn)
      /* The question was the button's own (it is the control, asking), and
         the answer is information: it is said the way every other one is,
         and the button goes back to being what it was. */
      rest();
      W.Notify.say(DONE, { kind: "loss", icon: "trash" });
    });
    return b;
  }

  /* THE STUDIO SIGNATURE, AT THE FOOT OF THE CARD. The motor already draws it
     in the bottom-left corner of the title screen out of CONFIG.brand — the
     newrare mark, the studio's name and the build's version (packages/shell/
     shell.js, Brand) — and that screen is two seconds long now. A version
     number is what a player is asked for when something is wrong with a build,
     so it has to sit where a player can go and READ it, and the options card is
     the one surface that opens from everywhere.

     Same mark, same two lines, same `brand-*` classes: only `#brand-sig` is
     pinned to a corner, so the block laid out in the flow of a card inherits
     the type, the colour and the discretion of the one on the title screen
     without a second description of what a signature looks like.

     It is FLUSH LEFT (menu.css, `.web-sig`), which is where every row of this
     card starts: a centred block in a column of left-aligned rows reads as a
     footer, and the card's foot belongs to nothing — the wipe stands under
     the card, not in it. */
  function brandSig() {
    var brand = CONFIG.brand;
    if (!brand || !brand.mark) return null;

    var sig = el("div", "web-sig");
    var img = document.createElement("img");
    img.className = "brand-mark";
    img.src = brand.mark;
    img.alt = "";
    sig.appendChild(img);

    var copy = el("div", "brand-copy");
    copy.appendChild(el("div", "brand-line", brand.label || "Newrare"));
    /* No number in the manifest is not an error, and the empty node collapses
       on its own (.brand-ver:empty, packages/shell/motor.css). */
    copy.appendChild(el("div", "brand-ver", brand.version ? "v" + brand.version : ""));
    sig.appendChild(copy);
    return sig;
  }

  /* The four switches and the signature. The same rows serve the menu's
     OPTIONS and the card that opens over a paused round (section 5b) — one
     options screen, reached from two places. The wipe is not one of them: it
     is openOptions' foot, under the card. */
  var extraRows = [];
  function fillOptions(box) {
    row(box, "music", COPY.music, toggle("music"));
    row(box, "sfx",   COPY.sfx,   toggle("sfx"));
    row(box, "pops",  COPY.pops,  toggle("pops"));
    /* THE ONE ROW THAT IS NOT ALWAYS THERE. It names the buildings of a
       VILLAGE, so a game that has none is not offered a switch for a screen it
       does not own — and there is nowhere else this could sit, since a village
       has no chrome of its own to hang it from. */
    if (window.__VILLAGE__) row(box, "tag", COPY.labels, toggle("labels"));
    row(box, "lang",  COPY.language, langPair());
    /* ROWS A FRONT ADDS (docs/FRONTS.md): the shell knows no front by name, so
       a front that moves a control of the band into this card — the casual
       one's notice log and DEV door — hands over a function that writes its
       rows with the same `row` every option is made of. */
    for (var x = 0; x < extraRows.length; x++) extraRows[x](box, row);
    /* The signature closes the settings. */
    var sig = brandSig();
    if (sig) box.appendChild(sig);
  }

  /* HELP IS ONE SCREEN AND NOT TWO. The map's level 0 opens this same fill,
     which is why the demo stage is MOVED into whichever body asked for it last
     and handed back on the way out (parkDemo): a SKIN dresses `.demo-*` by
     id-free selectors, so the game's own artwork follows the stage rather than
     being copied with it. */
  function fillHelp(box) {
    box.appendChild(el("div", "web-help-line", COPY.tagline || CONFIG.tagline || ""));
    var demo = $("intro-demo");
    if (demo) box.appendChild(demo);           // moved, not cloned
    /* THE PAINTED HAND. The motor's stroked finger is the playable's; a build
       that carries the shell's artwork acts the gesture out with the painted
       one (CONFIG.shellArt.hand, same pose: cuff down, fingertip up). Only the
       picture is swapped — the box, the drop shadow and every SKIN's
       choreography stay on `.demo-hand` as they were. */
    var handArt = CONFIG.shellArt && CONFIG.shellArt.hand;
    var hand = demo && demo.querySelector(".demo-hand");
    if (hand && handArt) hand.style.backgroundImage = 'url("' + handArt + '")';
    /* THE RULES A SENTENCE CANNOT HOLD. The intro is one line and must stay one
       line — it is read by a player who has not started yet — but a game whose
       fight has a second term in it (games/stratideck's tier) has somewhere to
       say so exactly once: `web.copy.<lang>.help`, a short list, under the demo
       that has just shown the gesture. It is the manifest's like every other
       string a game writes, so there is no second place to look and no game
       named in this file. A game that declares none gets the card it has
       today, byte for byte.

       NOT `help`: that key is this menu's own word for the HELP entry, and a
       game that wrote a list into it replaced the button's label with five
       sentences. The rules have a key of their own. */
    if (COPY.helpRules && COPY.helpRules.length) {
      var rules = el("ul", "web-help-rules");
      for (var r = 0; r < COPY.helpRules.length; r++) {
        rules.appendChild(el("li", "", COPY.helpRules[r]));
      }
      box.appendChild(rules);
    }
    /* THE BOOK, ONE LINE THAT IS TWO THINGS. The card above is the game in
       one look and must stay that short; everything else it has to say — the
       biomes, the objects, what a special card does — is a page of its guide
       (packages/webshell/guide.js). A mechanic met in a round is named by a
       notice wearing the guide's book (Notify.learn), and a tap on it opens
       its page over the paused round. This line says so, the book drawn inside
       the sentence, so a player knows the chip is a door before they meet one
       — and the line IS the way in: a tap on it opens the guide's contents,
       over this card, so closing the guide comes back here. A game that
       publishes no guide never builds it. */
    if (GD()) {
      var note = el("button", "web-help-note",
        GD().tip().replace("{book}", '<span class="nt-go">' + icon("book", "ico") + "</span>"));
      note.type = "button";
      note.setAttribute("aria-label", GD().label());
      note.addEventListener("click", function () { GD().open(); });
      box.appendChild(note);
    }
    /* NO ROW OF KEYS HERE. The keys a desk plays with are the motor's, acted
       on the stage and named in the legend under it (shell.js, Demo) — both
       inside the node moved in above, and both gone on a phone, where the
       finger already says everything. */
  }

  /* ── 5a. the ranking, a view ──────────────────────────────────────────── */

  /* WHERE THE PLAYER STANDS, until there is a board to stand on. An online
     ranking is phase 5 of packages/meta; what this screen has today is the
     player's own save, and it is worth a screen of its own — thirty levels
     cleared a star at a time, a level earned a round at a time, a collection
     earned a pull at a time. So it is TWO PAGES of one sheet:

       RECORDS   ONE SCREEN, no scroll: the score of the board (every
                 level's best, summed) under the trophy, the player's level
                 and its bar, three figures out of a total — stars, stickers,
                 levels cleared — and the line that says the online board is
                 on its way. The figures of the climb open LEVELS on a tap, and
                 the stickers open the collection
       LEVELS    the climb as a table: level 0, the thirty in their bands
                 (each band's own stars on a bar in its header), then the
                 endless star — the stars, the best score and the tries of
                 each, and a crown on the one the player scored best on

     It is a VIEW and not a card because it is a place, and it stands in the
     same sheet as the album and the shop. It opens on RECORDS every time: the
     screen is read top down, and the table is the detail under the summary.
     A game with no map keeps the first page alone, and a game with no wallet
     keeps it without the level and the stickers — the best score is the one
     figure every build has. */
  var rankBox, rankBody, RK = null;

  /* A game with modes besides its climb publishes their records
     (`Game.records()`, below), and they are a page of their own: RECORDS is
     one screen with no room left, and a mode is not a level of the board. */
  function moded() { return !!(W.Game && W.Game.records); }

  function rankTabs() {
    var tabs = [{ key: "rec", label: COPY.rankRecords, icon: "trophy" }];
    if (levelled()) tabs.push({ key: "lv", label: COPY.rankLevels, icon: "star" });
    if (moded()) tabs.push({ key: "md", label: COPY.rankModes, icon: "medal" });
    return tabs;
  }

  function buildRanking() {
    /* THE SHEET EVERY ROOM OF THE PLACE STANDS IN (packages/webshell/
       view.js, section 6b) — the hub, the veil, the title and the bar. No
       button in its header where the band is the way home; the sheet adds
       one where there is no band (view.js). */
    rankBody = el("div"); rankBody.id = "web-rank-body";
    RK = VW.sheet({ id: "web-rank", tag: "section", body: rankBody, home: COPY.menu });
    rankBox = RK.box;
    RK.tab = "rec";
    if (levelled() || moded()) RK.pages(rankTabs(), rankPick);
  }

  function rankPick(key) {
    if (RK.tab === key) return;
    RK.tab = key;
    rankBody.scrollTop = 0;
    paintRanking();
    W.Sound.ui("tap", 0.45);
  }

  /* A FIGURE IS A DOOR TO WHAT IT COUNTS. The figures of the climb open
     LEVELS, the table they sum — where the player goes to see which level to
     go back to — and the stickers open the collection, the machine that
     draws the missing ones. */
  function door(node, label, go) {
    node.classList.add("rk-go");
    node.setAttribute("role", "button");
    node.setAttribute("tabindex", "0");
    node.setAttribute("aria-label", label);
    node.addEventListener("click", go);
    node.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); go(); }
    });
  }
  function toLevels(node) { door(node, COPY.rankLevels, function () { rankPick("lv"); }); }
  function toAlbum(node, tab) {
    door(node, MT.text("album"), function () { if (tab && AL.openTab) AL.openTab(tab); else AL.open(); });
  }

  function showRanking() {
    RK.tab = "rec";
    RK.cur = null;                  // an arrival, not a page change (view.js, light)
    paintRanking();
  }

  function rkNum(v) { return Number(v || 0).toLocaleString(LANG === "fr" ? "fr-FR" : "en-US"); }
  function rkFill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }
  /* The painted piece where the build has one, the stroke otherwise. */
  function rkArt(role, stroke, cls) { return artImg(role, cls) || icon(stroke, cls); }

  /* THE FIGURES COUNT UP as the sheet settles, because a number that is
     simply there is a number nobody looks at — and this screen has nothing
     else to do but be looked at. One clock for all of them, cut short by a
     repaint (a page change, the language), which writes the final figures. */
  var rkTick = 0;
  function countUp(nodes) {
    var id = ++rkTick, t0 = 0, DUR = 0.9, DELAY = 0.25;
    function step(now) {
      if (id !== rkTick) return;
      if (!t0) t0 = now;
      var t = Math.max(0, (now - t0) / 1000 - DELAY) / DUR, k = 1 - Math.pow(1 - Math.min(1, t), 3);
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].textContent = rkNum(Math.round(nodes[i].__to * k));
      }
      if (t < 1) requestAnimationFrame(step);
    }
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = rkNum(0);
    requestAnimationFrame(step);
  }

  function paintRanking() {
    RK.setHead(COPY.scoresTitle, "");
    if (levelled() || moded()) {
      RK.relabel(rankTabs());
      RK.light(RK.tab);
    }
    rankBody.innerHTML = "";
    rankBody.classList.toggle("rk-lv", RK.tab === "lv");
    /* RECORDS is ONE SCREEN and never scrolls (view.js, `fixed`): it is a
       summary, and a summary read half at a time is not one. */
    rankBody.classList.toggle("fixed", RK.tab === "rec");
    var counters = [];
    if (RK.tab === "lv" && levelled()) paintRankLevels(counters);
    else if (RK.tab === "md" && moded()) paintRankModes(counters);
    else paintRankRecords(counters);
    countUp(counters);
  }

  /* A figure the clock counts up to. */
  function counted(cls, to) {
    var n = el("b", cls, rkNum(to));
    n.__to = to;
    return n;
  }

  function paintRankRecords(counters) {
    var best = Number(W.Store.get("bestScore", 0)) || 0;
    var BD = levelled() ? LV.board() : null;

    /* THE TROPHY AND THE ONE NUMBER UNDER IT. The painted cup where there is
       one, standing in a sunburst, and under it the SCORE OF THE BOARD — the
       best score of every level, added up — because it is the one figure
       that grows with every level played rather than with one lucky round.
       A game with no map has no board, and keeps the best score the motor
       writes on endRound. `.web-best` is the node tools/test/views.mjs asks
       for. */
    var hero = el("div", "rk-hero",
      '<span class="rk-cup"><span class="rk-rays"></span>' + rkArt("trophy", "trophy", "rk-cup-i") + "</span>" +
      '<span class="rk-lbl">' + (BD ? COPY.rankSum : COPY.best) + "</span>");
    var bestN = counted("web-best", BD ? BD.sum : best);
    hero.appendChild(bestN);
    counters.push(bestN);
    var tries = BD ? BD.tries : 0;
    if (tries) hero.appendChild(el("span", "rk-rounds",
      tries === 1 ? COPY.rankRound : rkFill(COPY.rankRounds, { n: rkNum(tries) })));
    else if (!best) hero.appendChild(el("span", "rk-rounds", COPY.noScore));
    if (BD) toLevels(hero);
    rankBody.appendChild(hero);

    /* THE PLAYER'S LEVEL, at the size the band over this screen cannot give
       it: a ring round the number, then three rows on the same two edges —
       the name and how far into this level, the bar, and under it the whole
       account's xp on the left and what is left before the next level on the
       right, under the part of the bar still empty. */
    if (metaed()) {
      var p = MT.levelAt(), pc = Math.max(0, Math.min(100, 100 * p.into / p.need));
      var card = el("div", "rk-player rk-wide rk-in",
        '<span class="rk-ring" style="--p:' + pc.toFixed(1) + '"><b>' + p.level + "</b></span>" +
        '<span class="rk-pl">' +
          '<span class="rk-pl-row">' +
            '<span class="rk-pl-t">' + COPY.rankPlayer + "</span>" +
            '<span class="rk-pl-fig">' + rkArt("xp", "xp", "rk-xp-i") +
              "<b>" + rkNum(p.into) + "</b><i>/ " + rkNum(p.need) + "</i></span>" +
          "</span>" +
          '<span class="rk-bar"><u style="width:' + pc.toFixed(1) + '%"></u></span>' +
          '<span class="rk-pl-row rk-pl-sub">' +
            "<span>" + rkFill(COPY.rankXpAll, { n: rkNum(MT.xp()) }) + "</span>" +
            "<span>" + rkFill(COPY.rankXpNext, { n: rkNum(p.need - p.into), l: p.level + 1 }) + "</span>" +
          "</span>" +
        "</span>");
      rankBody.appendChild(card);
    }

    /* THE TOWER, for a game that has one (tower.js): the same card as the
       player's, on the same two edges — the game's own bricks where the ring
       is, its name, then the height it stands at as the big figure with the
       record on the right edge. It opens the album on the tower. */
    var TWR = window.__TOWER__;
    if (metaed() && TWR && TWR.active() && TWR.stats) {
      var ts = TWR.stats();
      var tw = el("div", "rk-player rk-wide rk-tower rk-in",
        '<span class="rk-tw-pic">' + TWR.tabIcon() + "</span>" +
        '<span class="rk-pl">' +
          '<span class="rk-pl-t">' + COPY.rankTower + "</span>" +
          '<span class="rk-pl-row rk-tw-row">' +
            '<b class="rk-tw-h">' + ts.height + "</b>" +
            '<span class="rk-pl-fig">' + rkArt("trophy", "trophy", "rk-xp-i") +
              "<i>" + rkFill(COPY.rankTowerRec, { h: ts.record }) + "</i></span>" +
          "</span>" +
        "</span>");
      tw.style.setProperty("--i", 1);
      toAlbum(tw, "tower");
      rankBody.appendChild(tw);
    }

    /* FIGURES OUT OF A TOTAL, one row, each on its own bar. The sum has no
       tile: it is the number under the cup. */
    var tiles = [];
    if (BD) {
      tiles.push({ k: "star", art: rkArt("star", "star", "rk-t-i"), v: BD.stars, of: BD.max, lbl: COPY.rankStars });
    }
    if (metaed()) {
      tiles.push({ k: "sticker", art: rkArt("sticker", "sticker", "rk-t-i"), v: MT.owned(), of: MT.total(), lbl: COPY.rankStickers });
      if (MT.piecesTotal && MT.piecesTotal()) {
        tiles.push({ k: "puzzle", art: rkArt("puzzle", "puzzle", "rk-t-i"), v: MT.pieces(), of: MT.piecesTotal(), lbl: COPY.rankPieces });
      }
    }
    if (BD) {
      tiles.push({ k: "cleared", art: icon("check", "rk-t-i"), v: BD.cleared, of: BD.levels, lbl: COPY.rankCleared });
    }
    if (tiles.length) {
      var grid = el("div", "rk-grid n" + tiles.length);
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i];
        var tile = el("div", "rk-tile rk-in k-" + t.k);
        tile.style.setProperty("--i", i + 2);
        tile.appendChild(el("span", "rk-t-ico", t.art));
        var fig = el("span", "rk-t-fig");
        var v = counted("", t.v);
        fig.appendChild(v);
        counters.push(v);
        if (t.of) fig.appendChild(el("i", "", "/ " + rkNum(t.of)));
        tile.appendChild(fig);
        tile.appendChild(el("span", "rk-t-lbl", t.lbl));
        if (t.of) {
          tile.appendChild(el("span", "rk-bar",
            '<u style="width:' + (100 * Math.min(1, t.v / t.of)).toFixed(1) + '%"></u>'));
        }
        if (t.of && t.v >= t.of) tile.classList.add("full");
        if (t.k === "sticker") toAlbum(tile);
        else if (t.k === "puzzle") toAlbum(tile, "gallery");
        else toLevels(tile);
        grid.appendChild(tile);
      }
      rankBody.appendChild(grid);
    }

    rankBody.appendChild(soonNote());
  }

  /* MODES: one card a mode, out of the game's own `Game.records()` →
     `[{ key, title, label, value, figure, sub }]`, every string already
     through Lang.t. `value` is what the card writes (a score, a time), and a
     number in `figure` is counted up to like every figure of this sheet; a
     mode never played has neither and says so with `sub`. */
  function paintRankModes(counters) {
    var list = W.Game.records() || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var card = el("div", "rk-mode rk-in k-" + (r.key || i));
      card.style.setProperty("--i", i + 1);
      card.appendChild(el("span", "rk-md-t", up(r.title || "")));
      var fig = el("span", "rk-md-fig");
      if (typeof r.figure === "number") {
        var v = counted("", r.figure);
        fig.appendChild(v);
        counters.push(v);
      } else fig.appendChild(el("b", "", r.value != null && r.value !== "" ? String(r.value) : "–"));
      card.appendChild(fig);
      if (r.label) card.appendChild(el("span", "rk-md-l", up(r.label)));
      if (r.sub) card.appendChild(el("span", "rk-md-s", r.sub));
      rankBody.appendChild(card);
    }
    rankBody.appendChild(soonNote());
  }

  /* THE PROMISE, said once and at the foot of both pages: there is a board
     coming, and this is what it will be about. */
  function soonNote() {
    return el("div", "rk-soon rk-in",
      '<span class="rk-soon-i">' + icon("rocket") + "</span>" +
      '<span class="rk-soon-t"><b>' + COPY.soonTitle + "</b><i>" + COPY.soonScores + "</i></span>");
  }

  function starsHtml(s) {
    var out = '<span class="rk-stars">';
    for (var i = 1; i <= 3; i++) out += '<span class="rk-s' + (i <= s ? " on" : "") + '">' + icon("star", "rk-s-i") + "</span>";
    return out + "</span>";
  }

  function paintRankLevels(counters) {
    var BD = LV.board(), i, r;

    /* The crown goes on the ONE level the player scored best on — the only
       answer this page can give to "which one am I good at" before a board
       tells them against whom. */
    var topN = 0, topV = 0;
    for (i = 0; i < BD.rows.length; i++) if (BD.rows[i].best > topV) { topV = BD.rows[i].best; topN = BD.rows[i].n; }

    var sum = el("div", "rk-sum rk-in"), fig = el("span", "rk-sum-s", rkArt("star", "star", "rk-sum-i"));
    var sb = counted("", BD.stars);
    fig.appendChild(sb);
    fig.appendChild(el("i", "", "/ " + BD.max));
    sum.appendChild(fig);
    sum.appendChild(el("span", "rk-bar", '<u style="width:' + (100 * BD.stars / BD.max).toFixed(1) + '%"></u>'));
    counters.push(sb);
    rankBody.appendChild(sum);

    var table = el("div", "rk-table");
    table.appendChild(el("div", "rk-row rk-colhead",
      "<span>" + COPY.rankLevel + "</span><span></span><span>" + COPY.rankBest +
      "</span><span>" + COPY.rankTries + "</span>"));

    /* EVERY ROW THAT CAN BE PLAYED IS A SHORTCUT: a tap starts that level,
       the way its node on the map would. A shut level stays inert. Level 0
       opens the Help card, which is what its node on the map does too. */
    function playRow(row, n, label) {
      door(row, label, function () { LV.play(n); });
    }

    /* LEVEL 0 — no star and no score, only whether it was read. */
    var tuto = el("div", "rk-row rk-tuto" + (BD.tuto ? " seen" : ""),
      '<span class="rk-n">?</span>' +
      '<span class="rk-name">' + COPY.rankTuto + "</span>" +
      '<span class="rk-note">' + (BD.tuto ? icon("check", "rk-ok") + COPY.rankTutoSeen : COPY.rankTutoNew) + "</span>");
    door(tuto, COPY.rankTuto, openHelp);
    table.appendChild(tuto);

    /* THE THIRTY, in their bands. A band is a run of consecutive levels
       sharing a name, which is what `from` already guarantees and what the
       map's own rows give when it is left out. */
    var band = null, bandBox = null, bandStars = 0, bandMax = 0, bandHead = null;
    function closeBand() {
      if (!bandHead) return;
      bandHead.querySelector(".rk-bs").innerHTML = rkArt("star", "star", "rk-bs-i") + bandStars + "<i>/ " + bandMax + "</i>";
      bandHead.querySelector("u").style.width = (100 * bandStars / bandMax).toFixed(1) + "%";
      if (bandStars >= bandMax) bandHead.classList.add("full");
    }
    for (i = 0; i < BD.rows.length; i++) {
      r = BD.rows[i];
      if (r.band !== band) {
        closeBand();
        band = r.band; bandStars = 0; bandMax = 0;
        bandBox = el("div", "rk-band");
        bandHead = el("div", "rk-bandhead",
          '<span class="rk-bn">' + r.bandName + "</span>" +
          '<span class="rk-bar"><u></u></span><span class="rk-bs"></span>');
        bandBox.appendChild(bandHead);
        table.appendChild(bandBox);
      }
      bandStars += r.stars; bandMax += 3;
      var state = r.stars === 3 ? "perfect" : r.stars ? "done" : r.played ? "tried" : r.open ? "open" : "lock";
      var row = el("div", "rk-row st-" + state + (r.n === topN ? " top" : ""),
        '<span class="rk-n">' + r.n + "</span>" +
        starsHtml(r.stars) +
        '<span class="rk-best">' + (r.n === topN ? icon("crown", "rk-crown") : "") +
          (r.played ? rkNum(r.best) : state === "lock" ? icon("lock", "rk-lock") : "—") + "</span>" +
        '<span class="rk-tries">' + (r.tries || "") + "</span>");
      if (r.n === topN) row.title = COPY.rankTop;
      if (r.playable) playRow(row, r.n, COPY.rankLevel + " " + r.n);
      bandBox.appendChild(row);
    }
    closeBand();

    /* LEVEL 31 — the endless star: shut until the board is perfect, then a
       best score like any level, without stars to wear. */
    var endless = el("div", "rk-row rk-endless" + (BD.bonus ? " open" : ""),
      '<span class="rk-n">' + rkArt("starBurst", "star", "rk-burst") + "</span>" +
      '<span class="rk-name">' + COPY.rankEndless + "</span>" +
      (BD.bonus
        ? '<span class="rk-best">' + (BD.endlessTries ? rkNum(BD.endless) : COPY.rankEndlessOpen) + "</span>" +
          '<span class="rk-tries">' + (BD.endlessTries || "") + "</span>"
        : '<span class="rk-note">' + rkFill(COPY.rankEndlessLock, { t: BD.max }) + "</span>"));
    if (BD.bonus) playRow(endless, BD.bonusN, COPY.rankEndless);
    table.appendChild(endless);

    rankBody.appendChild(table);
    rankBody.appendChild(soonNote());
  }

  /* ── 5b. the corner: options and help, from anywhere ─────────────────── */

  /* TWO CONTROLS IN THE BOTTOM-RIGHT CORNER OF EVERY SURFACE BUT THE TITLE
     SCREEN, and a third one while a round is running.

     They used to be the round's alone — a playable has nowhere to go and
     nothing to configure, the round IS the ad — which left a player standing
     on the map with no way to the options but the screen they had already
     left, and the rules of the game written in a panel of that same screen.
     So the pair moved into the view system (packages/webshell/view.js) and
     follows the player: help, and the switches.

     Not in the top band: that is the game's on a round and the wallet's on a
     view. The corner is where the title menu's own entries are, so leaving a
     screen and coming back stay on the same side, and nothing about a round
     has to move to make room. The other bottom corner is the level pill's.

     THE THIRD CONTROL IS THE WAY OUT, and since there are several ways out
     — the round again, home, the map — its pictogram is the MENU and not one
     of the destinations: the card it opens (`openLeave`) lists the three.

     THE FOURTH IS THE GUIDE, between the way out and help, on a round only:
     the book that opens every rule of the game on its contents
     (packages/webshell/guide.js), so the round's foot bar reads the same in
     every game — menu, guide, help, options (view.css, THE FOOT BAR). A game
     that publishes no guide has no book there. */
  function buildControls() {
    VW.corner([
      { name: "help",    icon: "help", label: COPY.help,    on: openHelp },
      { name: "options", icon: "gear", label: COPY.options, on: function () { openOptions(false); } }
    ]);
    labelControls();
  }

  function roundControl(on) {
    if (!on) { VW.cornerExtra(null); return; }
    var items = [{ name: "menu", icon: "menu", label: COPY.menu, on: openLeave }];
    if (GD()) items.push({ name: "guide", icon: "book", label: GD().label(),
                           on: function () { GD().open(); } });
    VW.cornerExtra(items);
    if (GD() && GD().sync) GD().sync();      // the count of NEW pages on the book
  }

  function labelControls() {
    VW.cornerLabels({ help: COPY.help, options: COPY.options,
                      home: villaged() ? COPY.toVillage : COPY.toMenu,
                      map: levelled() ? LV.text("map") : "" });
  }

  /* The column of wide buttons under the leave card: each is
     [act, icon, label, class, on], and `data-act` is what a test clicks. */
  function actions(box, list) {
    var bar = el("div", "web-actions col");
    for (var i = 0; i < list.length; i++) {
      var b = el("button", "btn " + list[i][3], bicon(list[i][1]) + "<span>" + list[i][2] + "</span>");
      b.type = "button";
      b.setAttribute("data-act", list[i][0]);
      b.addEventListener("click", list[i][4]);
      bar.appendChild(b);
    }
    box.appendChild(bar);
  }

  /* THE ONE QUESTION THAT THROWS A RUN AWAY, and it answers with where to go:
     RESUME first, said as a button as well as by the cross, then the three
     exits — the round again, home, the map — each of which loses the score. Same
     card as the options, and the only one in this shell with a column of
     buttons under it. */
  function openLeave() {
    if (W.state() !== "playing") return;
    /* The state is still "playing" while the outro plays (the loop is left
       turning for the slow motion — packages/shell/shell.js), and a round that
       is already over is not one to pause or to leave. */
    if (W.ending && W.ending()) return;
    var h = panelModal("leave", COPY.leaveTitle, function (body) {
      body.appendChild(el("div", "web-note", COPY.leaveNote));
      var list = [
        ["resume", "play", COPY.resume, "", function () { h.close(); }],
        ["again", "reset", COPY.again, "btn-plate", function () { h.close(); replay(); }],
        ["home", "home", villaged() ? COPY.leaveVillage : COPY.menu, "btn-plate",
         function () { h.close(); leave(); }]
      ];
      if (levelled()) {
        list.push(["map", "map", up(LV.text("map")), "btn-plate",
                   function () { h.close(); leave(); LV.open(); }]);
      }
      actions(body, list);
    }, openLeave);
    return h;
  }

  /* The same round again, from the top: the level being played where there
     is a map (the endless run included), a free round otherwise. startGame
     tears the running round down itself, and writes no score for it. */
  function replay() {
    var n = levelled() ? LV.current() : 0;
    if (n) { LV.replay(n); return; }
    W.start();
  }

  /* Leaving is the one path that throws a round away, so the score is not
     written: endRound is what records a best, and it is deliberately not
     called here. The state hook does the rest — the card, the world and the
     armed mode all reset on the way into the menu. */
  function leave() {
    W.Loop.stop();
    W.Round.stop();
    W.Music.unduck();
    W.setState("intro");
    /* Home, not the map: the village where there is one — the map is one of
       its buildings — and the title screen otherwise. */
    if (villaged()) VG().open();
  }

  /* ── 6. language, live ────────────────────────────────────────────────── */

  /* Changing the language rewrites what is on screen instead of reloading: the
     menu labels, the open panel, and the two end-screen buttons. The choice is
     stored, so it also wins on the next load — including over the ?lang= the
     site passes, which is the point of picking one here. */
  function setLang(code) {
    if (!STRINGS[code] || code === LANG) return;
    LANG = code;
    COPY = resolveCopy(code);
    W.Store.set(LANG_KEY, code);
    document.documentElement.lang = code;
    if (MD.setLang) MD.setLang(code);
    applyLang(code);

    if (levelled()) LV.setLang(code);
    if (metaed()) { MT.setLang(code); AL.setLang(code); DL.setLang(code); }
    if (armied()) AR().setLang(code);
    if (codexed()) CX().setLang(code);
    if (window.__LOADOUT__ && window.__LOADOUT__.active()) window.__LOADOUT__.setLang(code);
    if (GD()) GD().setLang(code);
    for (var i = 0; i < items.length; i++)
      items[i].node.textContent = (items[i].mt && metaed() ? MT.text(items[i].mt) : null) ||
                                  (items[i].lv && levelled() ? LV.text(items[i].lv) : null) ||
                                  COPY[items[i].key] || items[i].alt;
    if (COPY.tagline) $("intro-tagline").innerHTML = COPY.tagline;
    labelEnd();
    labelControls();
    if (VW.isOpen("ranking")) paintRanking();
    /* The open card is rebuilt in the new language rather than left in the old
       one: it is part of the screen, and the screen is what a language change
       rewrites. `again` is what each card handed the view system on the way
       up — the call that opens it again. */
    if (openCard && openCard.again) {
      var again = openCard.again;
      openCard.close();
      again();
    }
  }

  /* ── 6b. fitting the display type ─────────────────────────────────────── */

  /* The measuring itself is the motor's `Fit` (shell.js): the same four
     playables that wrapped their end title needed it too, so it moved down
     rather than being forked here. This file only tells it about the one piece
     of geometry the web target changes — #intro-title lives in #web-head,
     inset 44px, where the playable has it inside .screen's 48px.

     A game's own face is what makes the web case harder than the playable's:
     Orbitron's digits are 24% wider than -apple-system's, Bungee's caps 7%
     wider again, Bebas Neue's 40% narrower, so "OUT OF PULSES!" is 914px of a
     624px band at 96px in Orbitron. Nothing to re-tune per game — it is
     measured. */
  var Fit = W.Fit;
  Fit.room("intro-title", 632);

  function fitAll() { Fit.all(); }

  /* ── 7. the end screen ────────────────────────────────────────────────── */

  /* THE END SCREEN'S TWO WAYS OUT, AND THEY ARE THE SAME TWO EVERY TIME. On a
     map there is exactly one place to go — the map, which is where the next
     level, the wallet and the collection all are — and exactly one thing to do
     again, which is the level just played. Two icons say that in less room
     than two sentences did, and neither of them has to be re-read after the
     first round of the first session.

     WHAT CHANGES IS WHICH ONE SHINES, and it is the round that decides:

       three stars   the map is lit and the replay is a whisper — there is
                     nothing left to earn here, so the way on is the offer.
       one or two    both plain. Going on and going again are both reasonable
                     and the screen does not have an opinion.
       none          the replay is lit and the map is the whisper: the level
                     was not cleared, and the obvious next move is this level
                     again.

     A game with no map keeps the two words it always had — PLAY AGAIN and
     MENU — because neither of them is an icon anyone would read. */
  var btnAgain, btnMenu, btnMap, btnNext, endActs;

  /* THE END SCREEN'S THREE STARS, painted. They are the motor's own nodes and
     the motor writes a glyph into them (template/page.html), which every
     playable keeps — this only swaps what is INSIDE them on a web build that
     carries the artwork. The nodes, their ids, the reveal that lights them one
     by one and the slam it plays are untouched, so shell.js needs no branch.

     Once, at mount: the end screen is rebuilt every round but these three
     spans are not. The painted case is styled off the CHILD (`.star .eo-sti`)
     and never off a class on the star itself — shell.js rewrites `className`
     on every reveal, so a marker put there would survive exactly one round. */
  function paintEndStars() {
    var img = artImg("star", "eo-sti");
    if (!img) return;
    for (var i = 1; i <= 3; i++) {
      var n = $("star-" + i);
      if (n) n.innerHTML = img;
    }
  }

  /* THE THREE ICONS ARE THE MOTOR'S BUTTON (motor.css, BUTTON), large and
     alone: the one the round offers is `btn-shiny`, filled and ringed; the
     other two are the plate, and `eo-dim` turns a plate down to the muted
     ink — still a target, no longer asking. */
  var ACT = "btn btn-icon btn-lg eo-act";
  var TONE = { hero: "btn-shiny", calm: "", dim: "eo-dim" };

  function rewireEnd() {
    paintEndStars();
    btnAgain = unbind("btn-install");     // the map, on a map; PLAY AGAIN otherwise
    btnAgain.addEventListener("click", function () {
      if (levelled()) { toMenu(); return; }
      W.start();
    });

    btnMenu = unbind("btn-replay");       // the level again, on a map; MENU otherwise
    btnMenu.addEventListener("click", function () {
      if (levelled() && LV.last()) { LV.replayLast(); return; }
      if (levelled()) { W.start(); return; }
      toMenu();
    });

    /* The two are stacked by the motor and side by side here, so they are
       moved into a row of their own — moved, never copied: they are the
       motor's own nodes and everything it does to them (the `.show` that ends
       the reveal, the blur on the way out) still lands. */
    if (levelled()) {
      endActs = el("div"); endActs.id = "web-endacts";
      btnAgain.parentNode.insertBefore(endActs, btnAgain);
      endActs.appendChild(btnAgain);

      /* THE MAP, WHERE THE FIRST BUTTON IS THE VILLAGE. On a game with a hub
         the first button is home, and the map is one building of it — which
         made the climb two taps away from the score that is part of it. So
         the map gets its own button, second in the row — home · map · replay
         · next — and it lands where the house would, then opens the map over
         it: ESCAPE from there is the village, as from any building. The
         shell's own node, like NEXT, and it rides the same reveal through
         `#btn-replay.show ~ #btn-map` in menu.css — so it sits AFTER the
         motor's button in the DOM and is put back in front of it by `order`. */
      if (villaged()) {
        btnMap = el("button", ACT); btnMap.id = "btn-map";
        btnMap.type = "button";
        btnMap.addEventListener("click", function () { toMenu(); LV.open(); });
      }
      endActs.appendChild(btnMenu);
      if (btnMap) endActs.appendChild(btnMap);

      /* THE WAY ON — the third button, and the shell's own. The motor owns
         exactly two nodes on this screen and a NEXT LEVEL belongs to the level
         layer, not to the motor: a playable has no next level and the motor
         must not learn what one is (it still knows nothing of this front end
         but `onResult`). So it is built here, LAST in the row —
         map · replay · next — and it rides the motor's own reveal through
         CSS rather than a timer of its own: `#btn-replay.show ~ #btn-next` in
         menu.css. That also means `setState` taking `.show` off the motor's
         button on the way out of "end" takes this one with it, which is what
         keeps a dead button from sitting invisible over the next round. */
      btnNext = el("button", ACT); btnNext.id = "btn-next";
      btnNext.type = "button";
      btnNext.addEventListener("click", function () { LV.playNext(); });
      endActs.appendChild(btnNext);
    }
    labelEnd();
  }

  /* THE WAY BACK FROM A SCORE, and it is the same chain PLAY is: the village
     where there is one, the map where there is not, the title screen
     otherwise. A score screen puts the player back where they live, not where
     the round happened to start. */
  /* The word for "where the player lives", out of the strings the shell
     already writes: the meta layer's `home` where there is a wallet, the level
     layer's otherwise. */
  function MT_home() {
    return metaed() ? MT.text("home") : LV.text("home");
  }

  function toMenu() {
    W.Music.unduck();            // endRound ducked the bed for the reveal
    W.setState("intro");         // the state hook repaints the scene
    if (villaged() || levelled()) front();
  }

  /* The motor owns `.show` on these two — it is what ends the reveal and what
     makes them clickable at all — so the tone is written around it rather than
     over it. */
  function dress(btn, cls, tone) {
    var shown = btn.classList.contains("show");
    btn.className = cls + (tone ? " " + tone : "") + (shown ? " show" : "");
  }

  function labelEnd() {
    if (!btnAgain) return;
    if (!levelled()) {
      btnAgain.textContent = COPY.again;
      btnMenu.textContent = COPY.menu;
      dress(btnAgain, "btn btn-lg", "");
      dress(btnMenu, "btn btn-lg", "btn-plate");
      return;
    }
    var last = LV.last();
    var st = last ? last.stars : 0;
    /* THE FIRST BUTTON IS WHERE THE PLAYER LIVES. On a village that is the
       village — the map is one of its buildings — so the pictogram is the
       house, and it is the same destination the band's home chip and ESCAPE
       both mean. Without one it is still the map. */
    btnAgain.innerHTML = bicon(villaged() ? "home" : "map");
    btnAgain.setAttribute("aria-label", villaged() ? MT_home() : LV.text("map"));
    btnMenu.innerHTML = bicon("reset");
    btnMenu.setAttribute("aria-label", LV.text("replay"));
    /* The lit state is the MAP's, wherever the map is: the first button on a
       game without a village, its own button on one — and then the house is
       a plain way home that never takes part in the argument. */
    var mapTone = TONE[st >= 3 ? "hero" : st >= 1 ? "calm" : "dim"];
    dress(btnAgain, ACT, btnMap ? "" : mapTone);
    dress(btnMenu, ACT, TONE[st >= 3 ? "dim" : st >= 1 ? "calm" : "hero"]);
    if (btnMap) {
      btnMap.innerHTML = bicon("map");
      btnMap.setAttribute("aria-label", LV.text("map"));
      btnMap.className = ACT + (mapTone ? " " + mapTone : "");
    }
    /* NEXT IS NEVER DRESSED. The other two trade the lit state between them
       because what the round earned decides which of "go on" and "try again"
       is the offer; this one is the same size and the same weight whatever
       happened, so it never competes with the answer to that question.

       It is HIDDEN rather than disabled where there is no next level — after
       the last one, and after a round that did not clear its objective, where
       the level ahead is still shut. A control that cannot do anything is
       worse than one that is not there, and `hidden` also takes it out of the
       tab order. */
    if (btnNext) {
      btnNext.innerHTML = bicon("next");
      btnNext.setAttribute("aria-label", LV.text("next"));
      btnNext.className = ACT;
      btnNext.hidden = !LV.nextLevel();
    }
  }

  /* ── 8. keys ──────────────────────────────────────────────────────────── */

  /* ONE ORDER, AND THE STACK ALREADY KNOWS IT. ESCAPE used to mean five things
     in four files, each guarded against the other four; the view system answers
     it now — the top card, then the top view — and what is left here is the
     part that is not a screen at all: the round's own pause, and the SPACE the
     bootstrap reads as "start the round".

     Capture runs before the bootstrap's own window listener, which is what
     lets this file take a key the motor would otherwise act on. */
  function bindKeys() {
    window.addEventListener("keydown", function (e) {
      var esc = e.key === "Escape" || e.keyCode === 27;
      if (esc) {
        /* A card first, then a view, in the order they were opened. */
        if (VW.escape()) { e.preventDefault(); return; }
        /* ESCAPE during a round is the pause every game has: it opens the
           options over the frozen world, and a second press resumes. Not over
           a ceremony of the meta layer, though: the round is already over by
           then (the outro is still "playing" — packages/shell/shell.js) and
           pausing a finished round behind an open gift is a card over a card. */
        if (metaed() && MT.busy()) { e.preventDefault(); return; }
        if (W.state() === "playing") { e.preventDefault(); openOptions(false); return; }
        return;
      }
      /* SPACE from the title screen is "start the round" in the bootstrap, and
         with a map there is no round to start until a level is picked — so the
         key opens the map and never reaches the motor's own listener. */
      if ((e.key === " " || e.keyCode === 32) && (levelled() || villaged()) &&
          W.state() === "intro" && !VW.depth() && !MD.any()) {
        e.preventDefault(); e.stopPropagation(); front(); return;
      }
      /* Anything else, while a screen of this shell is in front of the game:
         the motor must not act on it. */
      if (!VW.depth() && !MD.any()) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }

  /* ── 9. mount ─────────────────────────────────────────────────────────── */

  // The motor calls init() on DOMContentLoaded too, and registered first, so by
  // the time this runs buildIntro() has already written the copy we overwrite.
  function mount() {
    document.documentElement.lang = LANG;
    /* Before buildIntro: the six CONFIG.copy nodes it writes go through the
       dictionary, so the title screen is never in English for a frame. */
    applyLang(LANG);
    Settings.apply();
    /* The level layer gets this file's dom helpers and its language, so the
       web shell has one `el`, one icon pack and one FR/EN mechanism rather
       than two. It must be mounted before buildIntro(), which asks it for the
       PLAY entry's label. */
    /* The meta layer gets the same three things the map does — this file's
       `el`, its icon pack and the language — so the shell has one dom helper,
       one pictogram set and one FR/EN mechanism rather than four. meta.js
       first: the album, the daily strip and the map's own header all draw
       through it. */
    /* The view system first of all: it is what every layer below defines its
       screens and opens its cards through, so it gets this file's dom helpers
       before any of them runs. */
    VW.mount({ el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG });
    if (MD.setLang) MD.setLang(LANG);
    if (metaed()) {
      var mapi = { el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG };
      MT.mount(mapi);
      AL.mount(mapi);
      DL.mount(mapi);
      /* The barracks is a room of the meta layer like the shop is: it spends
         that wallet and it writes that save, so it is mounted with it and
         never without it. */
      if (armied()) AR().mount(mapi);
    }
    /* The codex needs no wallet: a game's cards are read with or without one. */
    if (codexed()) CX().mount({ el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG });
    /* The loadout card needs the same: the language and the pictograms. */
    if (window.__LOADOUT__ && window.__LOADOUT__.active()) window.__LOADOUT__.mount({ el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG });
    /* The guide needs nothing but the language and the pictograms. */
    if (GD()) GD().mount({ el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG,
                           text: function (k) { return COPY[k]; } });
    /* This file's two cards, for the DEV view (packages/webshell/dev.js). */
    if (W.Dev) {
      W.Dev.entry({ group: "Shell", label: "Options", sub: "The options card, with the erase row", run: function () { openOptions(true); } });
      W.Dev.entry({ group: "Shell", label: "Help", sub: "The help card and the game's demo", run: openHelp });
    }
    if (LV) LV.mount({
      el: el, icon: icon, bicon: bicon, art: artImg, lang: LANG,
      /* ...and the way to the Help CARD, so the map's level 0 opens the ONE
         help screen this shell has rather than a second copy of it. The map
         used to build its own panel for this, because a panel of the title
         screen could not be raised over a map; a modal is over everything by
         construction, so that whole second copy is gone. */
      help: openHelp
    });

    /* THE RANKING IS THIS FILE'S VIEW, the way the map is levels.js's and the
       album is album.js's: whoever owns the content registers it, and the view
       system owns the mounting, the stack, the back arrow and the bed. */
    VW.define("ranking", {
      build: buildRanking,
      node: function () { return rankBox; },
      show: showRanking,
      /* It carries the band like every other view: the level chip is what
         opened it and the other three are the way on, which is the only way
         off this screen now that nothing wears a back arrow. */
      hud: true,
      decor: { count: 2, spots: ["l", "r", "bl"], size: 140, opacity: 0.35, front: 0 }
    });

    buildIntro();
    /* Asked once the climb is mounted, which is what `fresh` reads (4c). */
    firstRun = firstLaunch();
    if (firstRun) $("screen-intro").classList.add("web-first");
    /* A front with no title screen: cloaked for good, and the home is the
       bottom of the stack (section 4, `direct`). */
    if (direct()) { $("screen-intro").classList.add("web-direct"); VW.root(true); }
    dressBackground();
    buildControls();
    rewireEnd();
    bindKeys();
    bindBed();

    /* The tagline is the motor's, written in English in CONFIG.tagline; a game
       that ships a translated one in its manifest (web.copy.<lang>.tagline)
       gets it in the Help panel — markup included, because the key words are
       wrapped in <b class="w-…">. */
    if (COPY.tagline) $("intro-tagline").innerHTML = COPY.tagline;

    /* Every arrival on the menu — the first one, and every return from a
       round — closes whatever panel was open and wipes the last frame of the
       world off the canvas, so the background is what shows through. */
    W.onState(function (state) {
      /* THE MOTOR'S STATE IS THE FLOOR EVERY VIEW STANDS ON: a round starting
         or an end screen arriving closes every screen and every card that was
         open in front of it, in one call, whatever opened them. */
      VW.floor(state);
      /* The first launch's round has left: the title screen may be seen again,
         and this arrival is the one it fades in on (section 4c). */
      if (firstOut && state !== "playing") { firstOut = false; uncloak(); }
      /* The way out belongs to a round; help and the switches belong
         everywhere but the title screen, and the view system decides that on
         its own (cornerSync). */
      roundControl(state === "playing");
      VW.cornerSync();
      /* Nothing to fit here any more: the motor sizes the end title and the
         score inside EndScreen.show, which runs after this hook. The two
         buttons are dressed though: on a map they are the MAP and THE LEVEL
         AGAIN, and which of the two shines depends on the round that just
         ended (see rewireEnd). */
      if (state === "end") { labelEnd(); return; }
      if (state !== "intro") return;
      toMenuBed();               // the menus' own quiet section of the track
      armMode(MODES[0]);         // ...and PLAY is the default mode again
      if (firstRun) launchFirst();   // ...or straight into level 1 (section 4c)
      else armSplash();          // ...once, on the first one (section 4)
      /* Ninety of ninety is reached on an end screen, so the golden veil is
         re-read on the way back rather than only at boot. */
      if (levelled()) LV.refreshVeil();
      W.clearWorld();
    });
    armMode(MODES[0]);
    if (W.state() === "intro") {
      if (firstRun) launchFirst(); else armSplash();
      W.clearWorld();
    }

    /* The title is sized off the game's own face, so it can only be measured
       once that face is really there: a data-URI @font-face is decoded
       asynchronously like any other. Fit now for the fallback metrics, and
       again when the real one lands. */
    fitAll();
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(fitAll);
    }
  }

  /* ── 10. the doors, for a front door that is not this one ─────────────── */

  /* WHAT EVERY TITLE ENTRY DOES, NAMED. The list in section 4 is one way to
     draw this screen and `packages/webshell/village.js` is the other — the
     same doors as buildings on a painted hub — so the ACTIONS come out of the
     markup that happens to hold them today.

     `play` is not in here on purpose, and it is the whole reason this shell
     still works: PLAY is the motor's own `#btn-start`, which is what keeps
     `startGame`, the SPACE key and Sound.unlock()'s user gesture exactly as
     they were. A village does not call a play function — it MOVES that node
     into the house that opens the round, so the click path is unchanged.

     It is published outside mount() because village.js reads it while it
     mounts, and the two run in load order: menu.js first, always. */
  window.__MENU__ = {
    levelled: levelled,
    /* The way out of a round with no score written, for a layer that asks
       the player whether to take it (army.js, the commander's surrender). */
    leave: function () { if (W.state() === "playing" && !(W.ending && W.ending())) leave(); },
    doors: {
      map: function () { if (levelled()) LV.open(); },
      ranking: function () { VW.go("ranking"); },
      shop: function () { if (metaed()) AL.openShop(); },
      album: function () { if (metaed()) AL.open(); },
      /* THE ROAD, over wherever the door was. A village has no menu for the
         strip to be a line of, so the building opens it as a card and the
         player picks their day on it — which is the week, where they are
         inside it and what tomorrow pays, none of which a door straight to
         today's reward ever showed (packages/webshell/daily.js, section 2b). */
      daily: function () { if (metaed() && DL && DL.active()) DL.openRoad(); },
      /* THE BARRACKS' DOORS. Every one of them is a place with a list to manage,
         so every one of them is a VIEW and not a card — and they are reached
         only from the hub, because the wallet band is the navigation and a
         roster is not a number the band carries. */
      deck: function () { if (armied()) AR().open("deck"); },
      infirmary: function () { if (armied()) AR().open("infirmary"); },
      prison: function () { if (armied()) AR().open("prison"); },
      recruit: function () { if (armied()) AR().open("recruit"); },
      defense: function () { if (armied()) AR().open("defense"); },
      /* EVERY CARD OF THE GAME, as a collection (packages/webshell/codex.js):
         a place with a list to read, so a view, reached from the hub. */
      cards: function () { if (codexed()) CX().open(); },
      options: function () { openOptions(true); },
      help: openHelp
    },
    /* The menu's own node and the head above it, so a village can put both
       away rather than build a second intro of its own: everything the shell
       does to this screen — the language, the bed, the end screen, the
       keys — keeps working on nodes that are still there. */
    node: function () { return menu; },
    text: function (k) { return COPY[k]; },
    /* The shell's one pictogram function — painted where the build carries
       the piece, stroked otherwise — for a front that draws its own doors
       (docs/FRONTS.md). */
    icon: icon,
    bicon: bicon,
    art: artImg,
    /* fn(box, row) writes rows of its own into OPTIONS, after the language */
    optionRows: function (fn) { extraRows.push(fn); },
    /* A MODE STARTED FROM A HOUSE (village.js, `"role": "mode"`): the same
       three steps as the title screen's mode entry — arm the key, drop the
       level the last round was armed with, start — and its word is the
       entry's, `mode<Key>` in `web.copy`. A key the manifest does not list
       starts nothing. */
    startMode: function (name) {
      if (!name || MODES.indexOf(name) < 0) return;
      armMode(name);
      if (levelled()) LV.clear();
      W.start();
    },
    modeLabel: function (name) { return name ? (COPY[modeCopyKey(name)] || name) : ""; },
    /* One switch is read by a layer below rather than applied to the motor —
       the village's labels — and it asks here rather than opening the Store key
       a second time: there is one settings object and one place it is read. */
    setting: function (k) { return Settings.get(k); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
