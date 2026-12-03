/* ===========================================================================
   LAB — MOBILE KIT (the script half of mobile-kit.css).

   What mobile-menu.html, mobile-stages.html and mobile-end-screen.html share:
   the games, the pictograms, the button builders, the frame, the panel's
   wiring and the stage that fits one frame or twelve.

   The LOOK of a button — material, colours, Play colour, corners, idle
   motion — and the game, the language and the notch are kept under ONE key
   in this browser, so a look picked on one page is the look of the other
   two. Everything else a page keeps under a key of its own.

   end-screen.html borrows MK.btn, MK.play, MK.topBar and the looks for its
   casual front, and reads a frame's tokens off MK.frame: a change to those
   signatures reaches it.

   A classic script on purpose (window.MK, no module): a module does not load
   over file://, and a lab page has to open by a double click.
   =========================================================================== */
(function () {
  "use strict";

  const MK = window.MK = {};
  const $ = MK.$ = (id) => document.getElementById(id);

  /* ---- the motor's upper(), copied from packages/engine/engine.js ------ */
  const upper = MK.upper = function (str) {
    var FROM = "ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŸ";
    var TO = "AAAAAACEEEEIIIINOOOOOOUUUUYY";
    var PAIR = { "Æ": "AE", "Œ": "OE", "ß": "SS" };
    var shouted = String(str == null ? "" : str).replace(
      /[a-zß-öø-ÿœ]+/g, function (run, at, whole) {
        var b = at > 0 ? whole.charAt(at - 1) : "", a = whole.charAt(at + run.length);
        if ((b >= "0" && b <= "9") || (a >= "0" && a <= "9")) return run;
        return run.toUpperCase();
      });
    var out = "", i, c, k;
    for (i = 0; i < shouted.length; i++) {
      c = shouted.charAt(i);
      if (PAIR[c]) { out += PAIR[c]; continue; }
      k = FROM.indexOf(c);
      out += k < 0 ? c : TO.charAt(k);
    }
    return out;
  };

  /* ---- the games: manifest theme (a, b), the SKIN's CTA (ca, cb, ct),
     web.font (f), which cut of <slug>-object-home the village gave each role
     (h), and web.levels (L): the five bands' names, the objective's range
     [from, to, step] and its sentence. Read off the sources on 2026-11-16;
     a game changed since is not followed. `p` is a PRIMARY colour picked for
     a game whose CTA is a red, which a kit reads as "danger": the hue that
     dominates its round (blight's rot is violet, gearball's volt is cyan).
     lab/mobile-button.html takes it for "go"; the SKIN is not changed. --- */
  const FONTS = MK.FONTS = {
    orbitron: ['"Orbitron"', 800], exo2: ['"Exo 2"', 800], baloo2: ['"Baloo 2"', 800],
    bungee: ['"Bungee"', 400], bebasneue: ['"Bebas Neue"', 400], russoone: ['"Russo One"', 400]
  };
  const GAMES = MK.GAMES = {
    arcider:       { a:"#35e8ff", b:"#7a4dff", ca:"#7cf9ff", cb:"#7a4dff", ct:"#03041a", f:"orbitron", h:{ shop:"01", map:"03", album:"05", play:"02", options:"04", ranking:"06" }, L:{ en:["Dusk","Day","Mist","Overcast","Night"], fr:["Crépuscule","Plein jour","Brume","Ciel couvert","Nuit"], o:[375,975,25], c:["Win the race or reach {n} m","Gagne la course ou atteins {n} m"] } },
    blight:        { a:"#ff8fab", b:"#7048e8", ca:"#ff8fab", cb:"#ff3d6b", ct:"#ffffff", p:"#9a3df2", f:"baloo2", h:{ play:"02", album:"05", map:"03", shop:"01", options:"04", ranking:"06" }, L:{ en:["Marsh","Ruins","Gorge","Castle","Throne"], fr:["Marais","Ruines","Gorge","Château","Trône"], o:[350,2300,50], c:["Score {n} before the blight takes the wall","Marque {n} avant la contamination totale"] } },
    bouncetry:     { a:"#ff3b57", b:"#2f86ff", ca:"#ffc061", cb:"#ff8a1a", ct:"#2a1400", f:"bungee", h:{ album:"05", shop:"01", map:"03", ranking:"06", options:"04" }, L:{ en:["Lava fields","Night works","Green forge","Machine hall","Furnace core"], fr:["Champs de lave","Usine de nuit","Forge verte","Salle des machines","Cœur du four"], o:[5,3,1], c:["Destroy the wall in {n} balls","Détruit le mur en {n} billes"] } },
    bridgessa:     { a:"#ff7a59", b:"#2ec4b6", ca:"#ffd27a", cb:"#f2a541", ct:"#2a1a06", f:"baloo2", h:{ play:"06", cards:"07", shop:"02", map:"01", album:"03", options:"08", ranking:"04" }, cards:true, L:{ en:["The beach","The lagoon","The terrace","The olive grove","The lantern square"], fr:["La plage","Le lagon","La terrasse","L'oliveraie","La place aux lanternes"], o:[500,1000,100], c:["Score {n} in a tournée","Marque {n} sur une tournée"] } },
    chainring:     { a:"#4bf5ff", b:"#4263eb", ca:"#4bf5ff", cb:"#00d0ff", ct:"#04040c", f:"exo2", h:{ album:"05", play:"06", map:"03", shop:"01", options:"04", ranking:"02" }, L:{ en:["Neon","Amber","Eclipse","Glacier","Nova"], fr:["Néon","Ambre","Éclipse","Glacier","Nova"], o:[700,4600,50], c:["Score {n} on the chart","Marque {n} sur la partition"] } },
    echomaze:      { a:"#7ef9ff", b:"#4ade80", ca:"#ff9ae8", cb:"#c026d3", ct:"#2b0033", f:"orbitron", h:{ play:"02", shop:"01", map:"03", album:"05", options:"04", ranking:"06" }, L:{ en:["Dark maze","False exits","Crystal lock","Live fence","Full surge"], fr:["Noir total","Fausses sorties","Verrou de cristal","Barrière active","Surcharge"], o:[500,3500,50], c:["Find the way out of the maze","Trouve la sortie du labyrinthe"] } },
    foldiers:      { a:"#f2b400", b:"#1f8a96", ca:"#ffd75a", cb:"#e2a40c", ct:"#2a1a02", f:"baloo2", h:{ shop:"01", album:"04", map:"03", ranking:"02", options:"05" }, L:{ en:["The Paper Isles","The Golden Plains","The Whispering Woods","The Frozen North","The Whole World"], fr:["Les Îles de papier","Les Plaines dorées","Les Bois murmurants","Le Grand Nord","Le Monde entier"], o:[1,1,1], c:["Win the stage","Gagne l'étape"] } },
    gearball:      { a:"#7ef9ff", b:"#ffb44f", ca:"#ff9a44", cb:"#e0362c", ct:"#2c0900", p:"#1bb9dc", f:"russoone", h:{ map:"03", shop:"01", album:"05", play:"06", options:"04", ranking:"02" }, cards:true, L:{ en:["Workshop","Glassworks","Maelstrom","Depths","Clockwork"], fr:["Atelier","Verrerie","Maelström","Profondeurs","Horlogerie"], o:[8000,16000,500], c:["Score {n} before the shift ends","Marque {n} avant la fin de la partie"] } },
    gelatile:      { a:"#3aa8ff", b:"#ff6fa8", ca:"#7fd0ff", cb:"#3a8cff", ct:"#06204a", f:"baloo2", h:{ album:"04", shop:"01", play:"05", map:"03", ranking:"02", options:"06" }, modes:[{ en:"Classic", fr:"Classique" }, { en:"Fast", fr:"Rapide" }], L:{ en:["Bubble Bath","Jungle Lodge","Crystal Cave","Rice Terraces","Coconut Beach"], fr:["Bain moussant","Cabane de la jungle","Grotte de cristal","Rizières","Plage des cocotiers"], o:[128,2048,128], c:["Get a {n} tile","Obtiens une tuile {n}"] } },
    grudgeon:      { a:"#e2364b", b:"#9b8cff", ca:"#e2364b", cb:"#7a1426", ct:"#fff4f0", f:"bebasneue", h:{ shop:"03", album:"04", play:"02", map:"01", ranking:"05", options:"07" }, L:{ en:["Night school","Hospital","Shrine forest","Drowned village","Gate of Yomi"], fr:["Ecole de nuit","Hôpital","Forêt du sanctuaire","Village englouti","Porte de Yomi"], o:[3,14,1], c:["Exorcise {n} Yokai","Exorcise {n} Yokai"] } },
    holepocalypse: { a:"#9fe03a", b:"#b46cff", ca:"#c4ff4a", cb:"#5fbf1a", ct:"#102006", f:"russoone", h:{ map:"03", album:"05", shop:"01", options:"06", ranking:"02" }, L:{ en:["Country Club","Desert Links","Bayou Course","Frozen Links","Graveyard Greens"], fr:["Country club","Links du désert","Parcours du bayou","Links gelés","Green du cimetière"], o:[2,4,1], c:["Survive {n} waves","Tiens {n} vagues"] } },
    marshmelt:     { a:"#ff9d2e", b:"#ff7a1a", ca:"#ffd166", cb:"#ff7a1a", ct:"#2a1000", f:"baloo2", h:{ shop:"01", map:"03", album:"05", play:"02", options:"04", ranking:"06" }, L:{ en:["Caldera","Frozen sulphur","Geysers","Fault lines","The core"], fr:["Caldeira","Soufre glacé","Geysers","Failles","Le cœur"], o:[1700,2000,50], c:["Score {n} without burning","Atteins un score de {n} sans brûler"] } },
    orbinity:      { a:"#7cf5ff", b:"#6d5cff", ca:"#b39bff", cb:"#6d5cff", ct:"#0b0620", f:"exo2", h:{ album:"05", play:"06", shop:"01", map:"03", ranking:"02", options:"04" }, L:{ en:["Inner system","Moons","Pulsars","Black hole","Rift"], fr:["Système intérieur","Lunes","Pulsars","Trou noir","Faille"], o:[500,2600,50], c:["Score {n} in one orbit run","Marque {n} points en une seule série d'orbites"] } },
    parrynormal:   { a:"#19e6ff", b:"#6b3fb8", ca:"#ffb43a", cb:"#ff7a1f", ct:"#2a1406", f:"bungee", h:{ album:"05", shop:"01", map:"03", play:"04", options:"06", ranking:"02" }, cards:true, L:{ en:["Haunted Forest","Graveyard","Witch's Swamp","Castle Crypt","Dragon's Throne"], fr:["Forêt hantée","Cimetière","Marais de la sorcière","Crypte du château","Trône du dragon"], o:[7,36,1], c:["Knock out {n} monsters","Mets KO {n} monstres"] } },
    pawko:         { a:"#ffb830", b:"#ff4d6d", ca:"#ffd166", cb:"#ff8c1a", ct:"#2a0a14", f:"baloo2", h:{ map:"03", album:"05", play:"02", shop:"01", ranking:"06", options:"04" }, cards:true, L:{ en:["Lobby","Tables","High roller","Vault","Jackpot"], fr:["Hall","Tables","Flambeur","Coffre","Jackpot"], o:[17000,60000,100], c:["Score {n} in five waves","Marque {n} points en cinq vagues"] } },
    radiam:        { a:"#35e0ff", b:"#8b6cff", ca:"#ffcf4d", cb:"#ff8a1f", ct:"#2a1400", f:"russoone", h:{ shop:"01", map:"03", play:"02", album:"05", options:"04", ranking:"06" }, L:{ en:["Atelier","Lagoon","Reliquary","Sumi","Circuit"], fr:["Atelier","Lagon","Reliquaire","Sumi","Circuit"], o:[2100,13900,100], c:["Score {n} before the eclipse","Marque {n} avant l’éclipse"] } },
    slipdeck:      { a:"#f5c451", b:"#3ddc97", ca:"#ffe08a", cb:"#f0b429", ct:"#241703", f:"bebasneue", h:{ shop:"01", map:"03", album:"05", options:"04", ranking:"02" }, cards:true, L:{ o:[475,3100,25], c:["Score {n} with one deck","Atteindre un score de {n} avec un seul paquet"] } },
    spinshock:     { a:"#40ecff", b:"#ff4fbe", ca:"#7ef4ff", cb:"#00bfff", ct:"#02121c", f:"bungee", h:{ map:"03", shop:"01", play:"02", ranking:"06", options:"04", album:"05" }, L:{ en:["Spark","Insulated","Split","Grounded","Overcharge"], fr:["Étincelle","Isolant","Scission","Masse","Surcharge"], o:[550,4000,50], c:["Score {n} in the dish","Atteins un score de {n} dans l'arène"] } },
    stratideck:    { a:"#f2c14e", b:"#5aa9ff", ca:"#ffe08a", cb:"#e0a52a", ct:"#2a1a02", f:"russoone", h:{ album:"02", map:"06", shop:"04", infirmary:"05", prison:"08", deck:"07", options:"03", ranking:"01", recruit:"09" }, army:true, L:{ en:["Outpost","Palisade","Warcamp","Siege","Citadel"], fr:["Avant-poste","Palissade","Camp de guerre","Siège","Citadelle"], o:[700,2700,50], c:["Grab the flag with no wounds, then take a prisoner to earn 3 stars","Récupère le drapeau sans blessure puis fais un prisonnier pour obtenir 3 étoiles"] } },
    triverse:      { a:"#3ce0ff", b:"#ff5ad4", ca:"#8ffff2", cb:"#2f9cff", ct:"#01121d", f:"orbitron", h:{ album:"05", play:"06", shop:"01", map:"03", options:"04", ranking:"02" }, L:{ o:[180,1200,20], c:["Reach {n} m across the three lanes","Atteins {n} m via les trois voies"] } },
    vipera:        { a:"#4dff9b", b:"#12b86a", ca:"#c6ff6b", cb:"#12b86a", ct:"#04220f", f:"baloo2", h:{ map:"03", album:"05", shop:"01", play:"02", ranking:"06", options:"04" }, L:{ en:["Jungle","Swamp","Temple","Volcano","Lair"], fr:["Jungle","Marais","Temple","Volcan","Repaire"], o:[100,650,25], c:["Reach {n} m without being torn apart","Atteins {n} m sans te faire déchiqueter"] } }
  };
  const ART = "../assets/image/";
  const embed = MK.embed = (g, name) => ART + "embed/" + g + "-" + name + ".webp";
  const shell = MK.shell = (name) => ART + "shell/" + name + ".webp";

  /* ---- lucide pictograms (assets/motor/lucide/), plus the one these pages
     draw themselves: the barred AD of a No ads button. --------------------- */
  const SVG = MK.SVG = {
    play: '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    prev: '<path d="m15 18-6-6 6-6"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    infinity: '<path d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m10 8 6 4-6 4z" fill="currentColor"/>',
    noads: '<circle cx="12" cy="12" r="10"/><text x="12" y="15.2" text-anchor="middle" font-size="8.6" font-weight="900" font-family="Arial,sans-serif" fill="currentColor" stroke="none">AD</text><path d="M4.9 4.9 19.1 19.1"/>'
  };
  const svg = MK.svg = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + SVG[k] + "</svg>";
  const img = MK.img = (src, cls) => '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + src + '" alt="" draggable="false" onerror="this.style.visibility=\'hidden\'">';
  /* a figure the way the shell writes it: 14 800 */
  MK.num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  /* the three stars of a level */
  MK.stars = (n, sz) => '<span class="st3"' + (sz ? ' style="--sz:' + sz + 'px"' : "") + ">" +
    [1, 2, 3].map((i) => img(shell("star"), i <= n ? "" : "off")).join("") + "</span>";

  /* ---- colour arithmetic, for what CSS cannot be handed as a class ------ */
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const hex = (c) => "#" + c.map((v) => ("0" + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join("");
  const mix = MK.mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const lum = (h) => rgb(h).reduce((s, v) => s + v, 0);

  /* ---- THE LOOK: two axes, and the presets that pair them ---------------- */
  MK.MATERIALS = {
    flat:"Flat", raised:"Raised", gloss:"Glossy", candy:"Candy", clay:"Clay",
    glass:"Glass", neon:"Neon", sticker:"Sticker", glow:"Glow", royal:"Royal"
  };
  MK.COLORS = {
    role:"Per role", pastel:"Pastel", deep:"Deep", tint:"Tinted", ramp:"Ramp", duo:"Duo",
    accent:"Accent", brand:"Brand", gold:"Gold", plate:"Plate", light:"Light"
  };
  MK.PLAYC = { skin:"Skin", green:"Green", gold:"Gold", accent:"Accent", red:"Red" };
  const LOOKS = MK.LOOKS = {
    arcade:  { label:"Arcade",  small:"raised · per role",  material:"raised",  colors:"role",   playc:"skin",  radius:0.28 },
    gloss:   { label:"Gloss",   small:"glossy · per role",  material:"gloss",   colors:"role",   playc:"gold",  radius:0.3 },
    candy:   { label:"Candy",   small:"candy · pastel",     material:"candy",   colors:"pastel", playc:"green", radius:0.38 },
    clay:    { label:"Clay",    small:"clay · ramp",        material:"clay",    colors:"ramp",   playc:"skin",  radius:0.42 },
    glass:   { label:"Glass",   small:"glass · per role",   material:"glass",   colors:"role",   playc:"skin",  radius:0.3 },
    neon:    { label:"Neon",    small:"neon · per role",    material:"neon",    colors:"role",   playc:"skin",  radius:0.24 },
    sticker: { label:"Sticker", small:"sticker · per role", material:"sticker", colors:"role",   playc:"gold",  radius:0.22 },
    clean:   { label:"Clean",   small:"glow · light",       material:"glow",    colors:"light",  playc:"skin",  radius:0.34 },
    royal:   { label:"Royal",   small:"royal · deep",       material:"royal",   colors:"deep",   playc:"gold",  radius:0.22 },
    night:   { label:"Night",   small:"glow · tinted",      material:"glow",    colors:"tint",   playc:"skin",  radius:0.3 },
    brand:   { label:"Brand",   small:"raised · brand",     material:"raised",  colors:"brand",  playc:"skin",  radius:0.28 },
    plate:   { label:"Plate",   small:"flat · plate",       material:"flat",    colors:"plate",  playc:"skin",  radius:0.5 }
  };
  const LOOK_KEYS = ["material", "colors", "playc", "radius"];
  function playColours(G, k) {
    if (k === "green") return ["#c0f56e", "#3fae1f", "#0e2a05"];
    if (k === "gold") return ["#ffe680", "#ff9d00", "#3d2200"];
    if (k === "red") return ["#ff8a8a", "#e02f45", "#ffffff"];
    if (k === "accent") return [mix(G.b, "#ffffff", 0.3), G.b, "#ffffff"];
    return [G.ca, G.cb, G.ct];
  }

  /* ---- words the three pages share: the shell's own -------------------- */
  MK.T = {
    play:   { en:"Play", fr:"Jouer" },
    home:   { en:"Home", fr:"Accueil" },
    stages: { en:"Levels", fr:"Stages" },
    stage:  { en:"Level", fr:"Stage" },
    tap:    { en:"Tap to close", fr:"Touche pour fermer" }
  };

  /* ---- state: shared keys under one key, the page's under its own; the
     hash wins over both, and #open=<what> is handed back apart. ----------- */
  const SHARED = ["game", "lang", "notch", "material", "colors", "playc", "radius", "idle"];
  const SHARED_KEY = "lab:mobile-kit";
  const BASE = { game:"vipera", lang:"en", notch:false, mode:"single", material:"raised", colors:"role", playc:"skin", radius:0.28, idle:true };
  let P, pageKey;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) { return {}; } };
  MK.opened = "";
  MK.state = function (key, defaults) {
    P = MK.P = Object.assign({}, BASE, defaults);
    pageKey = key;
    const mine = read(key), ours = read(SHARED_KEY);
    Object.keys(mine).forEach((k) => { if (k in P && SHARED.indexOf(k) < 0) P[k] = mine[k]; });
    SHARED.forEach((k) => { if (k in ours) P[k] = ours[k]; });
    location.hash.replace(/^#/, "").split("&").forEach((pair) => {
      const at = pair.indexOf("="); if (at < 0) return;
      const k = pair.slice(0, at), v = decodeURIComponent(pair.slice(at + 1));
      if (k === "open") { MK.opened = v; return; }
      if (k === "look" && LOOKS[v]) { LOOK_KEYS.forEach((x) => { P[x] = LOOKS[v][x]; }); return; }
      if (!(k in P)) return;
      P[k] = typeof P[k] === "boolean" ? (v === "1" || v === "true") : typeof P[k] === "number" ? +v : v;
    });
    if (!GAMES[P.game]) P.game = "vipera";
    if (!MK.MATERIALS[P.material]) P.material = "raised";
    if (!MK.COLORS[P.colors]) P.colors = "role";
    return P;
  };
  MK.save = function () {
    const ours = {}, mine = {};
    Object.keys(P).forEach((k) => { (SHARED.indexOf(k) < 0 ? mine : ours)[k] = P[k]; });
    try { localStorage.setItem(SHARED_KEY, JSON.stringify(ours)); localStorage.setItem(pageKey, JSON.stringify(mine)); } catch (e) {}
  };

  /* ---- the frame --------------------------------------------------------- */
  MK.bands = function () {
    const L = GAMES[P.game].L;
    return [0, 1, 2, 3, 4].map((i) => (L[P.lang] ? L[P.lang][i] : (P.lang === "fr" ? "Monde " : "World ") + (i + 1)));
  };
  /* the objective of level n, as the map lerps it out of the manifest */
  MK.objective = function (n) {
    const L = GAMES[P.game].L, o = L.o;
    const v = o[0] + (o[1] - o[0]) * (n - 1) / 29;
    const r = Math.round(v / o[2]) * o[2];
    return { n:r, text:L.c[P.lang === "fr" ? 1 : 0].replace("{n}", MK.num(r)) };
  };
  MK.frame = function (cls, inner, look, style) {
    const G = GAMES[P.game], f = FONTS[G.f];
    const L = look || P, pl = playColours(G, L.playc);
    const sh = (h) => (lum(h) > 380 ? "rgba(0,0,0,.4)" : "rgba(255,255,255,.35)");
    const vars = "--accent:" + G.a + ";--accent2:" + G.b + ";--cta-a:" + G.ca + ";--cta-b:" + G.cb + ";--cta-text:" + G.ct +
      ";--cta-sh:" + sh(G.ct) + ";--pl-a:" + pl[0] + ";--pl-b:" + pl[1] + ";--pl-t:" + pl[2] + ";--pl-sh:" + sh(pl[2]) +
      ";--web-font:" + f[0] + ",sans-serif;--web-fw:" + f[1] + ";--rad:" + L.radius + (style ? ";" + style : "");
    return '<div class="frame mt-' + L.material + " cl-" + L.colors + (P.idle ? " idle" : "") + (P.notch ? " ins" : "") +
      " " + cls + " enter\" style='" + vars + "'>" + inner + "</div>";
  };
  MK.scene = (name) => '<div class="scene" style="background-image:url(' + embed(P.game, name) + "),url(" + embed(P.game, "background-phone") + "),url(" + embed(P.game, "background-home") + ')"></div>';

  /* ---- the top bar: the mobile pills, or the shell's own band ----------- */
  MK.topBar = function (kind, home) {
    if (kind === "band") {
      return '<div class="mm-band">' +
        '<span class="ch home' + (home ? ' live" data-role="home' : "") + '">' + svg("house") + "</span>" +
        '<span class="ch lv" data-role="ranking">' + img(shell("xp")) + '7<span class="bar"><s></s></span></span>' +
        '<span class="ch coin" data-role="shop">' + img(shell("coin")) + "1 240</span>" +
        '<span class="ch" data-role="album">' + img(shell("sticker")) + "3/20</span>" +
        '<span class="ch" data-role="map">' + img(shell("star")) + "12/90</span></div>";
    }
    return '<div class="mm-top">' +
      '<div class="mm-lv"><span class="n">7</span><span class="bar"><s></s></span></div>' +
      '<div class="mm-cur">' + img(shell("coin")) + '<span data-wallet="coin">1 240</span><span class="mm-plus" data-role="shop">' + svg("plus") + "</span></div>" +
      '<div class="mm-cur">' + img(shell("ticket")) + '<span data-wallet="ticket">3</span><span class="mm-plus" data-role="shop">' + svg("plus") + "</span></div>" +
      '<span class="mm-gear" data-role="options">' + svg("settings") + "</span></div>";
  };

  /* ---- the button builders. Every button of a frame takes the next number
     of one sequence: its place in the entrance, its side of a duo, its step
     on the ramp. -------------------------------------------------------------- */
  let seq = 0;
  MK.begin = () => { seq = 0; };
  MK.btn = function (o) {
    const n = seq++, G = GAMES[P.game];
    const c = mix(G.a, G.b, (n % 6) / 5);
    const lb = o.label != null ? '<span class="mb-lb">' + upper(o.label) + "</span>" : "";
    const ic = o.icon ? '<span class="mb-ic' + (o.icCls ? " " + o.icCls : "") + '">' + o.icon + "</span>" : "";
    return '<button class="mb mb-' + o.kind + (n % 2 ? " alt" : "") + (o.cls ? " " + o.cls : "") + '"' +
      (o.role ? ' data-role="' + o.role + '"' : "") +
      ' style="--i:' + n + (o.c ? ";--r1:" + o.c[0] + ";--r2:" + o.c[1] : "") +
      ";--g1:" + mix(c, "#ffffff", 0.28) + ";--g2:" + mix(c, "#000000", 0.18) + (o.style ? ";" + o.style : "") + '">' +
      '<span class="mb-face">' + (o.cls && o.cls.indexOf("is-play") >= 0 ? '<span class="mb-glint"></span>' : "") +
      (o.pre || "") + ic + (o.inside ? lb : "") + (o.post || "") + "</span>" +
      (o.badge ? '<b class="mb-badge">' + o.badge + "</b>" : "") +
      (o.timer ? '<b class="mb-timer">' + o.timer + "</b>" : "") +
      (o.after || "") + (o.inside ? "" : lb) + "</button>";
  };
  MK.play = function (o) {
    return '<button class="mb mb-play is-play' + (o.cls ? " " + o.cls : "") + '" data-role="' + (o.role || "play") + '" style="--i:' + (seq++) + '">' +
      '<span class="mb-face"><span class="mb-glint"></span>' + (o.pre || "") +
      (o.icon === false ? "" : '<span class="mb-ic">' + (o.icon || svg("play")) + "</span>") +
      '<span class="mb-tx"><b>' + upper(o.label) + "</b>" + (o.sub ? "<i>" + upper(o.sub) + "</i>" : "") + "</span>" +
      "</span></button>";
  };

  /* ---- what is on the stage: one frame, every layout, or every look ----- */
  MK.items = function (presets) {
    if (P.mode === "compare") return Object.keys(presets).map((k) => ({ lay:k, cap:{ k:"lay", v:k, label:presets[k].label } }));
    if (P.mode === "looks") return Object.keys(LOOKS).map((k) => ({ lay:P.layout, look:LOOKS[k], cap:{ k:"look", v:k, label:LOOKS[k].label + " — " + LOOKS[k].small } }));
    return [{ lay:P.layout }];
  };
  MK.stage = function (list) {
    const grid = $("grid"), n = list.length, W = grid.clientWidth - 40, H = grid.clientHeight - 68;
    const capH = n > 1 ? 34 : 0;
    let best = { s:0 };
    for (let rows = 1; rows <= 3 && rows <= n; rows++) {
      const cols = Math.ceil(n / rows);
      const s = Math.min((W - 18 * (cols - 1)) / (720 * cols), (H - capH * rows) / (1280 * rows));
      if (s > best.s) best = { s, cols };
    }
    const s = Math.max(0.08, best.s), cols = best.cols || 1;
    let html = "";
    for (let r = 0; r * cols < n; r++) {
      html += '<div class="grow">' + list.slice(r * cols, r * cols + cols).map((it) =>
        '<div class="slot" style="width:' + 720 * s + "px;height:" + 1280 * s + 'px"><div class="fit" style="transform:scale(' + s + ')">' + it.html + "</div>" +
        (it.cap ? '<div class="cap"><button data-' + it.cap.k + '="' + it.cap.v + '">' + it.cap.label + "</button></div>" : "") + "</div>").join("") + "</div>";
    }
    grid.innerHTML = html;
    grid.querySelectorAll(".mb-badge").forEach(MK.ink);
    return grid;
  };

  /* ---- a count, centred on its ink ----------------------------------------
     CSS centres a glyph's advance box, and a figure is not drawn in the
     middle of its box: Orbitron's 1 is a stem on the right with a flag
     hanging out to the left, so its box sits dead centre in the disc and the
     stem stands 3 px to the right of it. The string is drawn once on a
     canvas in the badge's own face, and the centroid of its alpha is what
     goes on the disc's centre: the badge reads the difference as `--nx`, in
     em. One measure per face and string, taken once the face has loaded.
     packages/front-casual/core.js (`count`) is the same thing, shipped. */
  const INK_PX = 96, INK_MAX = 0.12, inkCache = {};
  const inkShift = function (font, s) {
    const cv = document.createElement("canvas");
    let c = cv.getContext("2d");
    c.font = font;
    const adv = c.measureText(s).width;
    if (!adv) return 0;
    const w = cv.width = Math.ceil(adv) + INK_PX * 2, h = cv.height = INK_PX * 2;
    c = cv.getContext("2d");
    c.font = font; c.textBaseline = "middle"; c.fillStyle = "#fff";
    c.fillText(s, INK_PX, INK_PX);
    const d = c.getImageData(0, 0, w, h).data;
    let sum = 0, mass = 0;
    for (let x = 0; x < w; x++) {
      let col = 0;
      for (let y = 0; y < h; y++) col += d[(y * w + x) * 4 + 3];
      sum += col * (x + 0.5); mass += col;
    }
    if (!mass) return 0;
    return Math.max(-INK_MAX, Math.min(INK_MAX, (sum / mass - (INK_PX + adv / 2)) / INK_PX));
  };
  MK.ink = function (node) {
    const s = node.textContent, cs = getComputedStyle(node);
    if (!s || !cs.fontFamily) return;
    const font = cs.fontWeight + " " + INK_PX + "px " + cs.fontFamily, key = font + "|" + s;
    const apply = () => {
      if (inkCache[key] == null) inkCache[key] = inkShift(font, s);
      if (node.textContent === s) node.style.setProperty("--nx", inkCache[key].toFixed(3) + "em");
    };
    if (inkCache[key] != null) return apply();
    document.fonts.load(font, s).then(apply, apply);
  };

  /* ---- the panel ---------------------------------------------------------
     A page writes its rows as data (`.seg[data-k]`, `[data-range]`,
     `[data-check]`), leaves `#look` empty for the look section and `#sibs`
     for the way to the two other pages, and hands over:
       render(enter)  draws the stage; enter === false keeps it still
       sync()         its own read-outs
       change(key)    a knob moved, before the redraw                       */
  /* ---- the panel's sections fold -------------------------------------------
     A long panel is a list of decisions nobody can scan. `MK.fold({ open })`,
     called once after `MK.panel`, puts every `<h2>` of the panel behind a
     chevron: a click (or Enter, or Space) folds what follows it, up to the
     next heading. `open` names the sections that start open; the reader's own
     choice is kept per page in the browser and wins. Nothing is wrapped or
     moved: a folded row only wears `.mk-folded`, so the page's own wiring and
     whatever it shows or hides by itself are untouched. */
  MK.fold = function (o) {
    o = o || {};
    const panel = $("panel"), key = "mk-fold:" + (location.pathname.split("/").pop() || "page");
    let st = {};
    try { st = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) {}
    const keep = () => { try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {} };
    const heads = Array.from(panel.querySelectorAll("h2"));
    /* a section is what follows its heading, up to the next heading or to a block that holds headings of its own (#look) */
    const body = (h) => { const out = []; for (let n = h.nextElementSibling; n && n.tagName !== "H2" && !n.querySelector("h2"); n = n.nextElementSibling) out.push(n); return out; };
    const set = (h, shut) => {
      h.classList.toggle("shut", shut); h.setAttribute("aria-expanded", shut ? "false" : "true");
      body(h).forEach((n) => n.classList.toggle("mk-folded", shut));
    };
    heads.forEach((h) => {
      const id = h.textContent.trim();
      h.dataset.fold = id; h.classList.add("mk-fold"); h.tabIndex = 0; h.setAttribute("role", "button");
      h.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
      set(h, id in st ? !!st[id] : (o.open || []).indexOf(id) < 0);
      const flip = () => { st[id] = !h.classList.contains("shut"); set(h, st[id]); keep(); };
      h.addEventListener("click", flip);
      h.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
    });
    /* and the two shortcuts, above the first section */
    const first = Array.from(panel.children).filter((n) => n.tagName === "H2" || n.querySelector("h2"))[0];
    if (!first) return;
    const bar = document.createElement("div"); bar.className = "mk-foldbar";
    bar.innerHTML = '<button type="button" data-all="0">Open all</button><button type="button" data-all="1">Fold all</button>';
    panel.insertBefore(bar, first);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      heads.forEach((h) => { st[h.dataset.fold] = b.dataset.all === "1"; set(h, st[h.dataset.fold]); });
      keep();
    });
  };

  const PAGES = [["mobile-menu.html", "Menu"], ["mobile-stages.html", "Stages"], ["mobile-end-screen.html", "End screen"], ["mobile-navbar.html", "Nav bar"]];
  MK.applyLook = function (k) { LOOK_KEYS.forEach((x) => { P[x] = LOOKS[k][x]; }); };
  MK.panel = function (opts) {
    const opt = (o) => Object.keys(o).map((k) => k + ":" + o[k]).join(",");
    const sibs = $("sibs");
    if (sibs) {
      const here = location.pathname.split("/").pop();
      sibs.className = "sibs";
      sibs.innerHTML = PAGES.map((p) => '<a href="' + p[0] + '"' + (p[0] === here ? ' class="on"' : "") + ">" + p[1] + "</a>").join("");
    }
    $("look").innerHTML =
      "<h2>Button look — shared by the three pages</h2>" +
      '<div class="presets looks" id="looks"></div>' +
      '<div class="row"><label>Material</label><div class="seg" data-k="material" data-opts="' + opt(MK.MATERIALS) + '"></div></div>' +
      '<div class="row"><label>Colours</label><div class="seg" data-k="colors" data-opts="' + opt(MK.COLORS) + '"></div></div>' +
      '<div class="row"><label>Play colour</label><div class="seg" data-k="playc" data-opts="' + opt(MK.PLAYC) + '"></div></div>' +
      '<div class="row" data-range="radius" data-label="Corners" data-min="0.08" data-max="0.5" data-step="0.02"></div>' +
      '<div class="row chk" data-check="idle" data-label="Idle motion (Play breathes and glints)"></div>';

    const redraw = (k, enter) => { if (opts.change) opts.change(k); MK.save(); MK.sync(); opts.render(enter); };
    MK.refresh = (enter) => redraw("", enter);

    const sel = $("game");
    Object.keys(GAMES).forEach((k) => { const o = document.createElement("option"); o.value = o.textContent = k; sel.appendChild(o); });
    sel.addEventListener("change", () => { P.game = sel.value; redraw("game"); });

    document.querySelectorAll(".seg[data-k]").forEach((seg) => {
      seg.dataset.opts.split(",").forEach((pair) => {
        const at = pair.indexOf(":"), v = pair.slice(0, at);
        const b = document.createElement("button");
        b.dataset.v = v; b.textContent = pair.slice(at + 1);
        b.addEventListener("click", () => {
          const k = seg.dataset.k;
          P[k] = typeof P[k] === "number" ? +v : v;
          redraw(k, k === "lang" || LOOK_KEYS.indexOf(k) >= 0 ? false : undefined);
        });
        seg.appendChild(b);
      });
    });
    document.querySelectorAll("[data-range]").forEach((r) => {
      const k = r.dataset.range;
      r.innerHTML = "<label>" + r.dataset.label + ' <b></b></label><input type="range" min="' + r.dataset.min + '" max="' + r.dataset.max + '" step="' + r.dataset.step + '">';
      r.querySelector("input").addEventListener("input", (e) => { P[k] = +e.target.value; redraw(k, false); });
    });
    document.querySelectorAll("[data-check]").forEach((r) => {
      const k = r.dataset.check;
      r.innerHTML = '<label><input type="checkbox"> ' + r.dataset.label + "</label>";
      r.querySelector("input").addEventListener("change", (e) => { P[k] = e.target.checked; redraw(k, false); });
    });
    const lk = $("looks");
    Object.keys(LOOKS).forEach((k) => {
      const b = document.createElement("button");
      b.dataset.v = k;
      b.innerHTML = LOOKS[k].label + "<small>" + LOOKS[k].small + "</small>";
      b.addEventListener("click", () => { MK.applyLook(k); redraw("look", false); });
      lk.appendChild(b);
    });

    MK.sync = function () {
      sel.value = P.game;
      document.querySelectorAll(".seg[data-k]").forEach((seg) => {
        seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(P[seg.dataset.k]) === b.dataset.v));
      });
      document.querySelectorAll("[data-range]").forEach((r) => {
        r.querySelector("input").value = P[r.dataset.range];
        r.querySelector("b").textContent = P[r.dataset.range];
      });
      document.querySelectorAll("[data-check]").forEach((r) => { r.querySelector("input").checked = !!P[r.dataset.check]; });
      lk.querySelectorAll("button").forEach((b) => {
        const L = LOOKS[b.dataset.v];
        b.classList.toggle("on", LOOK_KEYS.every((x) => L[x] === P[x]));
      });
      if (opts.sync) opts.sync();
    };

    /* a caption under a frame makes that frame the one on the stage */
    $("grid").addEventListener("click", (e) => {
      const cap = e.target.closest("[data-look]");
      if (!cap) return;
      MK.applyLook(cap.dataset.look); P.mode = "single"; redraw("look");
    });
    if ($("replay")) $("replay").addEventListener("click", () => opts.render());
    if ($("copy")) $("copy").addEventListener("click", () => {
      $("out").select();
      try { navigator.clipboard.writeText($("out").value); } catch (e) { document.execCommand("copy"); }
    });
    window.addEventListener("resize", () => opts.render(false));
    MK.sync();
    opts.render();
    if (document.fonts) document.fonts.ready.then(() => opts.render(false));
  };
  /* the panel's state as JSON: a CSS copy does not carry it */
  MK.out = function (keys) {
    const o = { game:P.game };
    LOOK_KEYS.concat(keys).forEach((k) => { o[k] = P[k]; });
    $("out").value = JSON.stringify(o, null, 2);
  };
})();
