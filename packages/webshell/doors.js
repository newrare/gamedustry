/*
  webshell — the DOORS: what every front door of a game leads to.

  A game's home is drawn by a FRONT (docs/FRONTS.md) — the painted village
  (village.js), or a front of its own package — and whatever draws it, the
  doors behind it are the same ones: the map, the collection, the shop, the
  ranking, the daily road, the options, the barracks' five, the codex, a mode.
  This file is what a front asks about them, and it is three answers:

    waiting(role)     how many things wait behind the door — the number a
                      badge writes, 0 for "nothing to say"
    label(role, h)    the word the door wears, out of the strings the shell
                      already writes (nothing is typed twice)
    open(role, h)     the function a tap on it runs

  Loaded after menu.js, whose actions and words it reads, and before any
  front. It draws nothing and knows no front by name.

  ES5-ish on purpose, like the rest of the shell.
*/
(function () {
  "use strict";

  var W = window.__WEB__;
  if (!W) return;                       // not a web build

  var MENU = window.__MENU__;
  if (!MENU) return;
  var LV = window.__LEVELS__ || null;
  var MT = window.__META__ || null;
  var DL = window.__DAILY__ || null;
  var AR = window.__ARMY__ || null;
  var CX = window.__CODEX__ || null;

  function levelled() { return !!(LV && LV.active()); }
  function metaed() { return !!(MT && MT.active()); }
  function armied() { return !!(AR && AR.active()); }

  /* ── 1. what is waiting behind each door ──────────────────────────────── */

  /* One entry per door that can have something to say, and every one of them
     reads a number the shell ALREADY keeps — nothing here is a second counter
     to keep in step with the first.

     `count` returns how many, and 0 is "nothing to say": it is what the badge
     writes and what decides whether the pulse runs at all. A door with no
     entry is never loud, which is most of them — a leaderboard, a shop and an
     options card have nothing to hand over.

     The collection reads `MT.unseen()`, which is the SAME signal the wallet
     band's album chip already wears a dot for (meta.js): two places saying the
     same thing from one source rather than two rules that drift apart. */
  /* A BADGE IS ABOUT THE NUMBER, so every one of these counts the thing the
     player would walk in and USE — not the fact that something is there. The
     collection used to report `MT.unseen()`, which is a boolean, and a boolean
     written into a badge is the word "true" standing over a house. */
  /* AND TWO OF THEM SAY IT ONCE. The collection's and the shop's badges are
     there so a player learns the room EXISTS; lit again for every ticket
     earned they were the loudest thing on the home, about rooms the player
     had walked into a hundred times. Both go out for good the first time the
     room is opened (`MT.visited`, kept in the save and erased with it) —
     whichever way in was taken, a door or a chip of the band. What has a
     CLOCK keeps its badge every time: today's gift, the barracks' rooms. */
  function unvisited(role) { return metaed() && !(MT.visited && MT.visited(role)); }

  var DOORS = {
    /* THE COLLECTION COUNTS WHAT PULLS THE MACHINE: ordinary tickets and
       super tickets together, because both are spent on that one screen and a
       player looking at the hub is asking "can I draw?" rather than "which
       currency do I hold?". The two are told apart inside, on the bet row that
       spends them. Until the album has been opened once, and never after. */
    album: function () { return unvisited("album") ? MT.tickets() + MT.supers() : 0; },
    /* THE DAILY ROAD COUNTS TODAY'S GIFTS — one, or none once it is taken. */
    daily: function () { return (metaed() && DL && DL.active() && DL.pending()) ? 1 : 0; },
    /* THE SHOP COUNTS THE TICKETS THE WALLET CAN PAY FOR, until it has been
       opened once: the first time the coins are worth walking in with is the
       moment to say there is a shop. (It counted the doubles on the shelf,
       which a player who has never been in does not have.) */
    shop: function () { return unvisited("shop") ? affordable() : 0; },
    /* The map, once, for a board nobody has opened: the one moment it is
       really true that there is something there the player has not had. After
       the first star it is the loudest building on the hub saying what the
       player already knows. */
    map: function () { return (levelled() && !LV.total()) ? 1 : 0; },
    /* THE BARRACKS' FOUR, and every one of them counts what the player would
       walk in and ACT on rather than what is merely in the room. The deck says
       how many slots are empty — a deck that is not full is the one thing on
       that screen that has to be finished before a battle; the infirmary and
       the prison count who is IN them, the cards the screen behind the door
       lists, because both rooms have six places and a full one is the news;
       the camp the recruits
       the wallet can actually pay for plus the squads back from a mission with
       a report to read. A roster of forty cards sitting quietly is not news,
       and a badge that reported it would never go out. */
    deck:      function () { return armied() ? AR.deckShort() : 0; },
    infirmary: function () { return armied() ? AR.inInfirmary() : 0; },
    prison:    function () { return armied() ? AR.inPrison() : 0; },
    recruit:   function () { return armied() ? (AR.camp ? AR.camp() : AR.affordable()) : 0; },
    /* the defense counts one thing, once: a camp with no defense standing,
       which is a flag nobody has planted yet */
    defense:   function () { return armied() && AR.defenseTodo ? AR.defenseTodo() : 0; }
  };

  /* How many tickets the coins in the wallet would buy. */
  function affordable() {
    var price = MT.ticketPrice();
    return price > 0 ? Math.floor(MT.coins() / price) : 0;
  }

  function waiting(role) {
    var fn = DOORS[role];
    if (!fn) return 0;
    var n = 0;
    /* Coerced rather than trusted: a door that answers with a boolean is
       answering the wrong question, and `Number` is what stops the answer
       reaching the screen as a word. */
    try { n = Number(fn()) || 0; } catch (e) { n = 0; }
    return n > 0 ? n : 0;
  }

  function doorOf(role, h) {
    if (role === "play") return function () { if (levelled()) LV.playTop(); else W.start(); };
    /* A MODE IS A DOOR TO A ROUND OF ITS OWN: the house names one key of
       `web.modes` (`"role": "mode", "mode": "classic"`) and the menu arms it
       and starts a free round, exactly as the title screen's mode entry does. */
    if (role === "mode") return function () { MENU.startMode(h && h.mode); };
    return MENU.doors[role] || function () {};
  }

  /* ── 2. the word, and the tap ─────────────────────────────────────────── */

  /* A house's word is the ROLE'S, and it comes out of the strings this shell
     already writes — nothing in a village is typed twice. */
  function label(role, h) {
    /* PLAY IS NAMED AFTER WHAT IT DOES and the map after where it goes. They
       shared one word while the play house WAS the map's door, and a levelled
       village then had a building labelled LEVELS / NIVEAUX where the player
       reads "play" — the verb, not the destination. The map keeps its own
       word; this one is the shell's PLAY in every language. */
    if (role === "play") return MENU.text("play");
    if (role === "mode") return MENU.modeLabel(h && h.mode);
    if (role === "map") {
      return levelled() ? LV.text("levelsEntry") : MENU.text("play");
    }
    if (role === "ranking") return MENU.text("leaderboard");
    if (role === "options") return MENU.text("options");
    if (role === "help") return MENU.text("help");
    /* The barracks names its own four, out of its own strings — a house's word
       is the ROLE'S and nothing in a village is typed twice. */
    if (armied() && AR.label(role)) return AR.label(role);
    if (role === "cards") return CX && CX.active() ? CX.label() : "";
    if (!metaed()) return "";
    if (role === "album") return MT.text("stickersEntry");
    if (role === "shop") return MT.text("shop");
    if (role === "daily") return DL && DL.active() ? DL.text("title") : "";
    return "";
  }

  window.__DOORS__ = { waiting: waiting, label: label, open: doorOf };
})();
