/* grudgeon's video pilot — injected by tools/video/shoot.mjs inside the Game
   module, just before its `return { reset: …`, so it reads the round's own
   state (the map's cells, the groups, the fight and whose turn it is) and
   plays it through the game's own handlers: onDown() on a room of the map,
   tapIcon() on a scroll of the hero in turn, the buttons of a card.

   It is a turn-based player at a watchable pace, not a strong one. On the map
   it walks to the nearest room worth seeing — a hero waiting to join first,
   then a fight, then a quiet room — and never into the way out or the
   master's room, which would end the round. In a fight each hero's turn
   waits a beat, then plays the scroll that hits hardest on the yokai's own
   rule (the preview's figure, the way the game shows it); a rule that locks
   every blow is answered with the gold card of the turn when there is one,
   with a guard otherwise; a hero in trouble is healed or guards. */
window.__PILOT = (function () {
  var HIST = 600;                    // the last ten seconds of the round, one flag a step
  var THINK = 22, MAP_THINK = 20, CARD_THINK = 40, RATE = 1.4;      // the round is sped up a little (Loop.rate): a watchable turn
  var hist = [], think = 0, mapT = 0, cardT = 0, cardTried = false, quiet = 0, ruleRun = 0, guardRun = 0, lastFoe = null;

  function fighting() { return !!(combat && combat.phase !== "done"); }

  /* --- the map ------------------------------------------------------------ */
  function worth(c, plan, g) {
    var v = plan.path.length;
    if (c.type === "ally" && c.ally) v -= g.heroes.length < 3 ? 5 : 1;
    else if (c.type === "fight") v -= 2;
    else if (c.type === "bonus" || c.type === "key") v -= 0.5;
    else if (c.type === "shop" || c.type === "upgrade" || c.type === "event") v += 1.5;
    else v += 0.5;
    return v;
  }
  function mapStep() {
    if (walk || held || blow > 0 || blowTo > 0 || !party || !groups.length || ended) { mapT = 0; return; }
    if (++mapT < (aim ? MAP_THINK : MAP_THINK + 10)) return;
    mapT = 0;
    var g = groups[gi], best = null, bv = 1e9, i, c, plan, v;
    if (aim) {                         // the path is shown: walk it
      onDown({ x: cellX(cells[aim.to]), y: cellY(cells[aim.to]) });
      return;
    }
    for (i = 0; i < cells.length; i++) {
      c = cells[i];
      if (c.state !== LIT || c.type === "exit" || c.boss) continue;
      plan = pathFor(g, i);
      if (!plan) continue;
      v = worth(c, plan, g);
      if (v < bv) { bv = v; best = c; }
    }
    if (best) onDown({ x: cellX(best), y: cellY(best) });
  }

  /* --- the cards of the map: a shop, an altar, an event -------------------- */
  function cardStep() {
    if (++cardT < CARD_THINK) return;
    var lay = document.getElementById("gd-card");
    if (!lay) return;
    var pick = lay.querySelector(".gd-picks button:not(.is-sold)");
    if (pick && !cardTried) { cardTried = true; cardT = 20; pick.click(); return; }
    cardT = 0;
    lay.click();
  }

  /* --- a fight ------------------------------------------------------------- */
  function hurtest(list) {
    var w = null, i;
    for (i = 0; i < list.length; i++) if (!w || list[i].hp / list[i].mhp < w.hp / w.mhp) w = list[i];
    return w;
  }
  function decide() {
    var C = combat, a = C.actor, ids = knownIds(a), al = alive(), i, id, s, r, v, best = null, bv = -1e9, bestR = null;
    var low = hurtest(al), hasHeal = ids.indexOf("blessing") >= 0 && a.sp >= SKILLS.blessing.sp;
    if (hasHeal && low && low.hp / low.mhp < 0.5) { tapIcon("blessing", "blue"); return; }
    if (a.hp / a.mhp < 0.3 && ids.indexOf("guard") >= 0) { tapIcon("guard", "blue"); return; }
    for (i = 0; i < ids.length; i++) {
      id = ids[i]; s = SKILLS[id];
      if (s.foe !== "hit" || s.sp > a.sp) continue;
      r = hitEstimate(a, id);
      v = (r.m.heal ? -r.dmg : r.dmg) / Math.max(0.7, s.w) - s.sp * 0.3 + (r.weak ? 4 : 0);
      if (v > bv) { bv = v; best = id; bestR = r; }
    }
    if (best && bestR && !(bestR.m.heal || bestR.m.bad || bestR.m.pct <= -50)) { ruleRun = 0; guardRun = 0; tapIcon(best, "red"); return; }
    // every blow is locked or eaten: the rule's own card opens the yokai, a guard waits it out
    if (ruleAction() && ruleRun < 4) { ruleRun++; tapIcon("rule", "red"); return; }
    if (ids.indexOf("guard") >= 0 && guardRun < 3) { guardRun++; tapIcon("guard", "red"); return; }
    guardRun = 0;
    tapIcon(best || "attack", "red");
  }
  function fightStep() {
    var C = combat;
    if (C.foe !== lastFoe) { lastFoe = C.foe; ruleRun = 0; guardRun = 0; }
    if (!canCast()) { think = 0; return; }
    if (++think < THINK) return;
    think = 0;
    decide();
  }

  return {
    step: function () {
      var f = fighting();
      hist.push(f ? 1 : 0);
      if (hist.length > HIST) hist.shift();
      if (!cells || ended || !started) return;
      Loop.rate(RATE);
      if (!card) { cardT = 0; cardTried = false; }
      if (f) { quiet = 0; fightStep(); return; }
      if (card) { cardStep(); return; }
      if (++quiet < 20) return;          // a fight just ended: the rooms fly home first
      mapStep();
    },
    focus: function () {
      try {
        if (combat && combat.foe && combat.foe.sx != null) {
          var f = combat.foe, p = toScreen(f.sx, f.sy - f.s * 0.45);
          return { x: Math.round(p.x), y: Math.round(p.y) };
        }
        if (cells && cur != null && geo) return { x: Math.round(cellX(cells[cur])), y: Math.round(cellY(cells[cur])) };
      } catch (e) { /* before the first frame */ }
      return { x: 360, y: 640 };
    },
    report: function () {
      var n = 0, i, down = 0;
      for (i = 0; i < hist.length; i++) n += hist[i];
      if (party) for (i = 0; i < party.length; i++) if (party[i].dead) down++;
      var frac = hist.length ? n / hist.length : 0;
      return { ok: !ended && down === 0 && frac >= 0.55, score: score, fight: +frac.toFixed(2), foes: foesDown, party: party ? party.length : 0, down: down, ended: !!ended,
               mode: card ? "card" : combat ? "fight:" + combat.foe.id + ":" + combat.phase : walk ? "walk" : "map",
               hp: party ? party.map(function (h) { return h.b.name[0] + h.hp + "/" + h.mhp; }).join(" ") : "" };
    }
  };
})();
