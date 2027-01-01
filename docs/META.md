# The meta layer — what a player owns, and what brings them back

The **web** and **android** targets are games people come back to. Thirty
levels and ninety stars gave them somewhere to *be*
([docs/LEVELS.md](LEVELS.md)); this layer gives them something to come back
*for* once a level is cleared — a wallet the score pays into, a collection with
holes in it, a machine that fills them, and a reason to open the game tomorrow.

The playable keeps none of it. A creative is one round shown once: it has no
wallet, no album and no tomorrow, which is why none of this is in the motor.

**One more layer stands on this one.** A game that declares `web.army` gets the
BARRACKS — a roster of cards the player owns, an infirmary, a prison and a
recruiting tent that spends the coins this wallet holds. It keeps its state in
this save (`save.ar`) for exactly that reason, and OPTIONS erases the two
together. See [docs/ARMY.md](ARMY.md).

**All thirteen games declare it.** A game gets the layer by carrying a
`web.meta` block and a sheet of twenty stickers, and nothing else — see
[Adding a game to it](#adding-a-game-to-it). The numbers a game writes there
are scaled to what it scores, and the coin rate is one of exactly two:
`coinsPer` is **1000** for a climb whose first objective is 2 000 points or
more (`radiam`, `pawko`) and **100** for every other game, so the coins of a
round are always its score with the last three or two digits dropped, times the
player's level — a sum a player does by eye. **The ticket price and the xp
rate are not written at all**: they are derived from one number, the game's
reference round (below), so a ticket costs the same number of rounds and a
round pays the same xp in every game.

### One unit: the round

Every game scores on its own scale, and the ticket price and the xp rate used
to be typed per game to match. They drifted: a ticket cost about eight rounds
of play on vipera and forty-five on chainring, a round paid 60 xp on pawko and
1 200 on gearball, and the gifts, which paid fixed sums, handed vipera's player
forty-six tickets out of one three-star box. Twenty minutes of play bought more
tickets than the album could use, and a gift of tickets or coins meant nothing.

So `tools/lib/economy.mjs` holds the rule and `tools/build/build.mjs` injects
its result into `CONFIG.web.meta` — a manifest that types `ticketPrice`,
`xpPer`, `roundCoins` or `galleryRounds` is refused:

| figure         | rule                                                                          |
| -------------- | ----------------------------------------------------------------------------- |
| `roundScore`   | a reference round: 1.5 × the objective a third of the way up the climb        |
| `ticketPrice`  | 20 reference rounds of coins at player level 3, `legible`                     |
| `xpPer`        | so that a reference round pays 100 xp                                         |
| `roundCoins`   | the coins of a reference round at player level 1                              |
| a puzzle piece | 1.5 reference rounds at the player's level, moved by the climb (section 3b)   |
| the gifts      | coins as a share of the ticket, xp as a share of the player's current level   |
| a level        | `500 · level^1.5` xp                                                          |
| the bonus      | the three-star boxes open on a level's FIRST perfect round, never on a replay |

A game whose objective is not its score — a distance, a count, a par — writes
`web.meta.roundScore` itself. Five do, and their figure is read off the code
rather than off play (arcider 1 000, triverse 1 600, vipera 600, bouncetry
3 000, grudgeon 900): the best score each level records in `prog:<slug>` is the
measurement that should replace it.

`node tools/lab/sim-economy.mjs` is the check: it plays a modelled session in
every game — one map level a round, 90 s a round, 30 % of levels three-starred
the first time, no ad and no daily road — and prints the player level and the
tickets held after 20 minutes and after two hours. On the rule above every game
reads the same: level 2 and about four tickets at 20 minutes, level 6 and about
twenty at two hours. It mirrors the formulas of `packages/webshell/meta.js`, so
a change to one is a change to make on the other.

```
title screen ──► LEVEL MAP ──► the round ──► end screen
   │  daily          │  wallet                   │  coins fly
   │  strip          │  album / shop             │  gift boxes
   ▼                 ▼                           ▼
   └──────────────► THE ALBUM ◄── the machine ◄── THE SHOP
```

______________________________________________________________________

## 1. The five things it holds

One save, `meta:<slug>`, beside the map's own `prog:<slug>` and apart from it
because the two are read and written on different screens and at different
rates — not because one outlives the other: OPTIONS erases all of a game's data
in one row, this save and the climb together.

| what      | where it comes from                                                                    | what it is for                            |
| --------- | -------------------------------------------------------------------------------------- | ----------------------------------------- |
| coins     | the round's score, converted AT the player's level — 14 800 pts → 14 coins, ×the level | buying tickets                            |
| tickets   | bought, given by the daily strip, dropped by a player level-up                         | one draw at the machine, 1 to 5 at a time |
| xp        | the same score on the flat rate, 100 xp a reference round                              | the player's own level                    |
| stickers  | twelve off the map, eight out of the machine, doubles from both                        | the collection, and the shop's stock      |
| the daily | the device's own date, and a run of seven                                              | a reason to open the game                 |

**The player's level is the rate the game pays at.** A round is worth
`score / coinsPer` coins **per level**: 14 565 points is 14 coins at level 1
and 140 at level 10. The level used to be a bar that handed out a ticket and
nothing else — a number with no consequence is a number nobody watches — and it
is now the one term in the payout the player owns.

**The score shows the rate.** `coinsPer` is 100 or 1000 and nothing else —
`tools/build/build.mjs` refuses any other value — so on the first beat of the
sum the end score splits in two: the digits that become coins turn gold, the
two or three the rate drops fade (`14 798` → **14**798 → `+14`).

**So the end screen writes the sum, not the total.** `+145` is a figure handed
down; `+14 × Lv 3 = +42` is a figure with a lever in the middle of it. The
three parts arrive one at a time (`gainLine` in `packages/webshell/meta.js`),
because a sum that appears whole is read as one number, and the multiplier is
written **even at level 1** — that is the only place a player ever learns the
lever is there.

**XP is deliberately NOT on that rate.** It is the flat conversion of the same
score, a hundred xp a reference round (`xpPer`), so one run moves the bar by the same
amount at level 1 and at level 10. A climb that also multiplied itself would
run away from the curve underneath it, and the curve is what the whole payout
now hangs off.

**A player level hands out a ticket.** It is the one thing that stops a player
who never buys one from staring at a machine they cannot use. The curve is
`500 · level^1.5` — level 2 in the first session, level 10 some seven hours of
play in: a season, not an afternoon. It was `350 · level^1.3`, which reached
level 5 inside twenty minutes, and since the level multiplies the coins a climb
that fast was the wallet running away with it.

### The xp of a round is read on the MAP, not where it is added

`addXp` moves the state and says nothing. It used to fire a callout from inside
itself, which is the moment the arithmetic happens and never the moment the
player is looking: a round's xp is added on the **end screen**, whose wallet
carries no level bar at all, under a cascade of coins that is still running.
The line landed over a reveal, about a bar nobody could see, and it announced a
reward that arrived before the screen that holds it.

So the gain is granted at once — it has to be, the end screen's own arithmetic
reads it back — and the **reading** waits, exactly the way a coin chip's figure
waits for its piece to land. `village.js` calls `Meta.arrive()` from its
`show()` — the village is where the end screen sends the player back, and an
event of the player's own climb is announced there, not on the map they open
to pick a level (`levels.js` calls it only for a game with no village). Rounds
played back to back without passing through the village add up: the bar runs
from where the player last saw it, and every level crossed is paid. It plays in
the one order that reads:

1. **the bar runs**, and it comes up EMPTY and fills to where the player now
   stands rather than sliding from the old figure to the new one. After a round
   the question is *how far am I*, and an empty bar filling answers it in one
   movement — forty points inside a level three hundred long is a twitch nobody
   reads as progress.
1. **`+N` is printed under it**, in the green every xp reward is drawn in,
   because a bar says how far along the player is and never how much just
   arrived. It **falls** where every other figure in this layer rises: rising
   is what a chip's figure does when it is earned, but xp has no chip — it has
   a bar, and a figure climbing off the level row crosses the bar it is
   explaining and lands on the header. It is also larger and held longer than
   the others (2.1 s against 1.3), because a coin chip counts up beside its own
   label and this IS the reading. It is cleared before the card opens: a number
   left under a blurred backdrop is a number nobody reads.
1. **then the card**, and only then. A level crossed is handed over the way
   every other reward in this layer is — its own title says what happened
   (*Level up!* / *Niveau supérieur !*), its eyebrow names the level reached
   as the PLAYER's (*Player level 2 reached*), and the ticket flies into the
   chip. It never titles itself *Level 2!*: one door away from a map of thirty
   numbered levels, a bare number reads as a level of the map. It carries `granted: true`, because `addXp` already paid it: the card
   reads the state, it does not move it a second time.

**A level crossed is still played in two**: the bar runs to the end of the
level that was left, then again from nothing at the new one. Without that the
second half is a bar jumping backwards, which reads as a loss. Measured on a
42 000-point round from level 1: 0 → full as LV 1 over ~500 ms, then LV 2 from
nothing to the remainder, and the card at ~1.1 s.

______________________________________________________________________

## 2. The album — twenty stickers, twelve of them earned

The collection is twenty per game, counted `x/20`, and an unowned one is drawn
as **its own silhouette** — the same picture through `brightness(0) invert(1)`.
No second asset to cut, no placeholder to draw, and the shape is exactly the
tease a collection needs: there is something here and you do not know what.

**A shadow the map pays for wears a padlock.** An unowned milestone sticker
(`MT.isMilestone`, the twelve below) carries a small gold lock in the corner
the `xN` badge takes on an owned tile, so it is told apart from a shadow the
machine can still roll: without it a player bets tickets on a picture no draw
can reach. The lock goes as soon as the sticker is owned (`.al-tile.earn .lk`,
`packages/webshell/meta.css`).

Twelve come off the map and nothing else:

| milestone                 | pays                             |
| ------------------------- | -------------------------------- |
| band 0…4 **passed**       | `awards[0…4]`                    |
| band 0…4 **passed clean** | `awards[5…9]`                    |
| all 30 levels cleared     | `awards[10]`                     |
| ninety of ninety          | `awards[11]` — **the shiny one** |

The band is the game's own **world** — the one the sticker names, read through
`web.levels.bands.from` (`bandIndex`) — and never the map's row band
(`bandOf`): the two disagree on levels 4, 6, 10, 11, 18, 23 and 24, and reading
the row band paid "Lagoon cleared" on level 10 with level 11 still to play.

**PASSED** is the climb having finished the band on a road it walked: a level
of a higher band cleared, or a cleared level of this band whose every way on
leaves it (level 30 for the top one). Only levels the climb *reached* count —
cleared and joined to level 1 by cleared levels — so a level started out of
order under the dev force passes nothing behind it. It is deliberately *not* "every level
of the band cleared" — a fork's two roads share a band and missing the road not
taken is a choice the map protects, so a rule that demanded both roads would
make five of the twelve unreachable for a player who chose.

**CLEAN** is the same band with every level the player *played* in it standing
at three stars: the road they walked, walked perfectly. A band nobody touched
is never clean by vacancy.

Milestones are paid **once, ever**, and the key stored is the milestone and not
the sticker — so renumbering a game's album later never re-pays a climb already
rewarded. They are swept on the end screen *and* on every arrival at the map: a
milestone crossed by a run the player walked away from is still crossed.

**A milestone sticker cannot drop from the machine until it has been earned.**
Otherwise the machine pays out the album's spine and the map's twelve rewards
stop meaning anything. Once earned it joins the pool like any other — as a
double, which is what the shop buys.

______________________________________________________________________

## 3. The machine, and the odds

Sixteen spheres in a glass globe, under gravity, colliding with each other and
with the curved wall, on a canvas. It is a **gumball machine and not a slot
reel**: no reels, no spin blur, nothing that reads as a bet — the player is not
gambling, they are collecting.

**The machine stands over the shelves.** A band at the top holds the machine
at half its drawn size and, beside it, the bet and DRAW; under it the twenty
stickers stand on **one shelf per rarity** — common, rare, then epic and
legendary side by side — and every shelf **opens on its own odds** (below). On
a tall phone it is one screen; on a short one the body scrolls rather than cut
the legendary shelf off, since that is the shelf worth drawing for.

**A shelf reads as a comparison with ONE ticket.** A row of pills reading
1 2 3 4 5 reads as a quantity — *draw five times?* — and the four percentages
that answer it stood in a column of their own, too far from it to be read as
the answer. So each shelf starts with one line: a track **notched where a
single ticket stands**, the gain the bet buys **hatched** past the notch (on
the common shelf, the share it gives up), then the chance in a pill; the
rarity's name and the owned count sign the shelf in its bottom-right corner.
The track is scaled to the most an ordinary bet reaches on that rarity, so
five tickets fill it and the super ticket runs past it, clamped. A chance that
moves swells when the bet bought it and shrinks when it took it away. Chosen in
`lab/sticker-album.html` — round 1 picked the shelves over four other layouts,
round 2 picked this *versus one* line over a staircase of bet pills and a
glass of balls coloured by the odds.

### What a draw eats, and what that buys

**The bet is the player's, from one ticket to five** (`web.meta.maxBet`), plus
the **super ticket** on the end of the row (below).

**The top tier is a dial and not a weight.** One ticket is one percent of a
legendary, five tickets are five, *exactly* — `web.meta.legendaryPer` is that
percent per ticket (1). A player counting tickets is doing arithmetic, and a
number they can do in their head is the only kind they can decide on. It is
taken off the top of the probability; the rest of the pool shares what is left.

Everything under it stays weighted: each extra ticket multiplies every tier
above common by `web.meta.luck` (1.7), which takes mass off common **without
ever reordering the ladder**. Boosting by `luck^rarity` instead — the first
shape this took — had epic overtake rare at four tickets, and a ladder that
inverts at the top of the price list is a ladder the player stops reading. On
radiam's pool:

| bet | common | rare  | epic  | legendary |
| --- | ------ | ----- | ----- | --------- |
| 1   | 88.1%  | 7.3%  | 3.5%  | 1.0%      |
| 2   | 81.0%  | 11.5% | 5.5%  | 2.0%      |
| 3   | 71.5%  | 17.2% | 8.3%  | 3.0%      |
| 4   | 59.8%  | 24.5% | 11.7% | 4.0%      |
| 5   | 46.8%  | 32.6% | 15.6% | 5.0%      |

Those five rows are a POOL being shared out, so they move with the board: once
the map has paid its milestone stickers in, the same five tickets read
32.9 / 52.1 / 10 / 5 — epic collapses and rare swells, because the bag it is
weighing changed.

### The super ticket

**Fifteen ordinary tickets' worth of coins for one pull**
(`web.meta.superPrice`, `ticketPrice * 15`, so 8 100 on radiam), and **four numbers that
never move**:

| tier          | super ticket |
| ------------- | ------------ |
| **legendary** | 30%          |
| **epic**      | 25%          |
| **rare**      | 20%          |
| common        | the rest     |

**Its tiers are PINNED, not weighted**, and that is what it is sold on. A
premium pull may not drift with the board the way the five rows above it do: it
promises the same four numbers every time it is bought, and a promise that
changes when a milestone is paid out is not one. `web.meta.superOdds` is the
three tiers above common, in rarity order — `[20, 25, 30]` — and **common takes
whatever is left** (25%). Each tier then splits its share evenly between the
stickers it actually has in the pool.

**A tier with nothing in it hands its share back.** The pool excludes a
milestone sticker until the map has paid it, so a board with no legendary left
to roll would otherwise be carrying 30% of probability that belongs to nobody —
and `roll()` walks the list subtracting until it goes under zero, so that slice
would land silently on the last sticker in the bag. The shares are renormalised
over the tiers that have members.

**It branches inside `chances()`**, the one function the readout and the roll
both go through — so the odds the player reads before they spend stay the odds
the machine rolls. That rule is what the whole machine is built on.

`SUPER_BET` is a **sentinel, not a quantity**: it is what `bet` is set to while
the super pill is armed, and the only thing it has to be is a value no count of
tickets can take (`-1`). It was 30 for one afternoon — a number that meant 30%
through the ordinary dial — which read as thirty tickets on a row of 1 2 3 4 5
and would have gone quietly wrong the day the odds changed. They did.

**It has no figure in the wallet band**, and neither has the ordinary ticket:
both are spent in exactly one place. So the count lives where it is bought (the
shop's header, and its second card) and where it is spent (the album's header,
and the sixth pill on the bet row, which carries the painted ticket and the
number beside it). Bought or won, it flies into the band's collection chip and
writes `+1` with its own painted ticket there, like an ordinary one. `save.st` is
the pocket, added to the save as a FIELD rather than a version bump: a board
with a climb and a collection in it must not be thrown away to make room for a
counter that starts at zero.

The piece is `assets/image/shell/ticket-super.webp` — the rainbow one of the
twelve on `game-object-ticket.png`, and the brightest on the sheet on purpose.
It sits beside the blue ordinary ticket on a shop card, on a bet pill and in a
draw button, and a colour is what tells two tickets apart at those three sizes;
a size cannot.

**A game must leave the machine at least one legendary.** The pool excludes a
milestone sticker until the map has paid it, so a game whose every legendary is
a milestone shows a permanent 0% on its top row and the dial has nothing to
turn — which is exactly where radiam started (`awards` ended `20, 17`, its two
legendaries). `awards[10]` moved to 19 *Gearhead*, which put *The Orbit* back in
the bag and left *Radiam!* as the 90/90 trophy.

**The odds are shown before they are rolled, and they are the same numbers.**
`Meta.odds(bet)` and `Meta.roll(bet)` read one `chances()` — a readout computed
from a second formula is a readout that will one day be a lie. They are read off
the pool that is actually left, so a tier the machine genuinely cannot roll
shows 0% and dims rather than vanishing, which would read as a bug.

**A bet the wallet cannot pay for is still selectable**, and only the DRAW
button refuses it. A player who can never *see* what five tickets would do has
no reason to save five.

**The wallet is the way to the shop**, here as on the map — and it is the same
NODE on both, the band the view system puts over every screen that carries one
(`packages/webshell/view.js`, section 5). Every chip of it is a door and every
one leads to the same screen from every screen: the house home, the level to the
ranking, the coins to the shop, the tickets to the collection, the stars to the
map. A chip standing on its own screen goes inert rather than missing — except
the house on the bare village, which is dropped: it is only a door, and a card
over the village brings it back. There
used to be a GET TICKETS button
under the machine, and it only existed when the wallet was empty — so the one
screen that had to teach the player where tickets come from was the one they
reached *before* running out. The number they are short of is the thing to tap.

The first version was twelve `<i>` tags jiggling on a CSS keyframe, and that is
what it looked like — nothing had weight, nothing fell, nothing ever left the
glass, so the modal that pays out could have opened without any of it. The
pleasure of a gumball machine is a pile of heavy things sloshing and then ONE of
them dropping, which is a simulation and not a transition. The draw is three
beats and each is the physics doing it:

1. **the slosh** — the globe itself moves, and the balls are thrown by a wall
   moving into them. That is how you shake a box; an impulse applied to each
   ball looks like sixteen balls deciding to move at once.
1. **the drop** — a hatch opens and exactly ONE ball can use it. The winner is
   the ball nearest the mouth, so the eye agrees with the choice, and it is the
   only one whose wall constraint has a gap in it: nothing else can leak out
   without a rule about it, which is why it is written that way round and not
   "the hole is small enough that probably only one will".
1. **the landing** — it falls down the chute and bounces into the tray, and the
   reveal opens on the landing rather than on a timer.

**And the glass refills**, at the start of the *next* draw rather than the end
of this one — so the ball that was taken is still in the tray while the reveal
is open, which is where the eye left it. A machine one ball lighter per draw is
empty by the fortieth, and the player who gets there is the one who played most.

Two things it is written to do that a keyframe cannot: it **sleeps** when the
pile settles (an album is a screen the player scrolls and leaves open, and a
frame loop that draws a motionless pile forever costs battery to do nothing),
and it reads its six ball colours off the frame's own theme tokens, so a SKIN
re-dresses it with no rule per game.

A trap worth keeping written down: **"this is the drawn ball" and "the flap is
open right now" are two different questions.** The gap in the glass is the
second; the chute and the tray below are the first. Gating them both on the flap
meant that the instant it shut behind the ball — which is what it is supposed to
do — the ball lost every wall it had and fell out of the world at 2 800 px/s. It
showed only as "the draw hangs", because the safety timeout was the thing that
ended it.

[`lab/gacha.html`](../lab/gacha.html) is where the ceremony was chosen and where
it is tuned: the gumball with its physics knobs, and the ten candidates beside it
in the album's own chrome — the five it beat (gashapon capsule, chest, foil pack,
wheel, orb) and five proposed after them against a fourth criterion, *a draw that
plays the same keyframe every time stops being watched*: `peel` (the sticker
leaves a backing sheet that keeps the hole), `blister` (a 5x4 sheet that IS the
album, one dome pushed through), `claw` (the cabinet, and the only one with a
travel in it), `hatch` (three procedural cracks, then the shell comes apart into
wedges of itself) and `press` (one heavy hit, a second flat). A candidate swaps in by replacing `buildMachine` and the
body of `onDraw`; nothing else in this layer moves, because the draw already
hands the reveal a sticker that was decided before it started.

**The sticker is decided before the balls move.** An animation that reads a
result is theatre; an animation that decides it while the player watches is a
machine they cannot trust. The three gift boxes work the same way: the three
rewards are rolled before the boxes are drawn, and the pick is an index.

### The two reveals, and they do not look alike

A sticker the player has never had is the reason the machine exists: it lands on
a white flash, throws two shockwaves, sparks off the frame, wears the reward
badge's turning sunburst in its own rarity colour, carries a **plated gold NEW
tag with a shine running across it**, and waits to be dismissed.

A double is not news, so it **burns off**: embers climbing the card out of a
lava glow at its foot, and a tag that is an outline and a whisper. A card that
celebrates a double teaches the player to stop reading the card.

**Neither of them closes itself, and neither carries a SELL.** The double used
to burn out after two seconds, which put a clock on a picture the player might
want to look at and made the card race the hand reaching for it — the hand
cancelled the clock, which is a rule nobody can see. Both cards now wait, and
their cross or a tap on the veil around them puts them away (ENTER, SPACE and
ESCAPE for a keyboard), which is how every card of this layer is dismissed. The price the shop would pay went
with the countdown: a till on a reveal is the wrong screen for that decision,
and the shop sells doubles two taps away, all of them at once, with the total in
front of the player.

**One control is left, and only while it can be used**: DRAW AGAIN, wearing the
ticket and what a pull costs in the machine's own sunken chip — the bet is a
standing choice made on a slider the player cannot see from here, so it is shown
leaving. A wallet with fewer tickets than the bet gets **no button at all**: a
control that cannot act is a wall, and the tap that closes the card is already
the way on.

Both effects are nodes the card is built with, animated by `meta.css`: no frame
loop for a card that holds still. Under `prefers-reduced-motion` the whole
`.al-fx` layer is *hidden* rather than frozen — every one of those nodes is
invisible only because its animation holds it at zero, so `animation:none` would
park a white disc and twenty-six embers on the card.

### The page a tile opens

A tap on a tile opens that sticker at size, and it is a page the player came to
**look** at: the picture, the rank, where it comes from, and how many they have
as a chip on the picture's corner — a number alone, the way a count is written
everywhere else in this layer, instead of *OWNED x3* spelled out as a caption
under the picture.

**It is a page of the VIEWER, not a card of its own** (`viewer` in
`packages/webshell/album.js`, section 5c). The album is twenty of these, and a
card that showed one had to be closed before the next tile could be aimed at.
The viewer takes the frame: the pages stand side by side in the order of the
shelves, a swipe turns one, and on a desk a mouse drag, the wheel, ← → and the
two arrows at the foot do the same. One line at the top says where the player
is (`7/20`), the cross in the top-right corner closes it — and so does a tap
anywhere, except the end of a drag, which is a page turned — and ESCAPE too.
The count of copies (`x2`) is on the picture's top-left corner. A page is filled
when it is next to the one on show and emptied two pages away.

**A sticker's name is never translated.** It is a proper noun — the title the
artwork was drawn under — and it reads the same on every board, which is what
lets a player say "I got Starstruck" to someone playing in the other language.
Every other word this layer writes goes through `Lang.t`; `Meta.name` does not.

**An unowned one is titled `???`**, not *NOT YET*. Its picture is already a
silhouette and its tile already reads `???`: the three marks ARE the name it
does not have, and a sentence at the top saying so takes the line where the
answer belongs.

**Where it comes from names what the player did**, not that something happened:
*REWARD EARNED* said only that the map had paid, which they already knew, and
the useful half is WHICH climb it was — that is the one the collection can send
them back to. The milestone is read off the sticker's own position in `awards`
and the band's name off `Levels.bandTitle`, so a game that renames a band or
re-points an award has no second table to keep in step:

| the sticker came from | the line reads                            |
| --------------------- | ----------------------------------------- |
| the machine           | WON FROM A DRAW                           |
| `awards[0…4]`         | EARNED BY CLEARING *Reliquary*            |
| `awards[5…9]`         | EARNED BY A CLEAN RUN THROUGH *Reliquary* |
| `awards[10]`          | EARNED BY CLEARING ALL 30 LEVELS          |
| `awards[11]`          | EARNED WITH A PERFECT 90/90               |

**And it has two tenses.** A sticker in the album says what was DONE; one still
missing says what to DO — the same milestone in the imperative, which turns a
page of the collection into a list of things to go and try:

| the sticker      | owned                       | still missing                   |
| ---------------- | --------------------------- | ------------------------------- |
| from the machine | WON FROM A DRAW             | WILL COME FROM A DRAW           |
| `awards[0…4]`    | EARNED BY CLEARING *Sumi*   | CLEAR *Sumi*                    |
| `awards[5…9]`    | EARNED BY A CLEAN RUN…      | MAKE A CLEAN RUN THROUGH *Sumi* |
| `awards[10]`     | EARNED BY CLEARING ALL 30…  | CLEAR ALL 30 LEVELS             |
| `awards[11]`     | EARNED WITH A PERFECT 90/90 | GET A PERFECT 90/90             |

A build with `web.meta` and no `web.levels` has no band to name, so
`Meta.milestoneLabel` returns null and the card falls back to the plain *REWARD
EARNED* — inventing a band name is worse than saying less.

### The shelves wear the ranks

**The shelves run up the ladder**, commons first and the legendaries last, and
within a shelf the sheet's own order — the last shelf being the one worth
drawing for is the better page to end on. The order is worked out once and
never moves: the album is a shape the player learns and then fills, so a tile
changes place because the ladder says where it belongs and never because
something was just drawn. A tile is the picture alone; the name is the card's,
one tap away — at a shelf's size it only ever read as an ellipsis.

**A tile's border is its rarity**, dimmer on one not owned yet. Twenty tiles in
one grid were twenty identical grey frames, so the only way to find out that
cell 20 holds a legendary was to open it — and the rank is the one thing a
collection is read for. It is on the border and not the fill, because the
sticker is painted artwork and the tile is its frame. An unowned tile carries it
too: it gives away nothing the card it opens did not already print, and a
silhouette in a gold frame is the best line this album has for *keep drawing*.

**The card takes the rank's colour**, poured down it from the top: twenty tiles
used to open twenty cards of the same near-black, with the one thing the player
came to read written as a line of text. It is a wash and not a fill — the
sticker is painted artwork and has to stay the brightest thing on the card — and
the title drops the motor's accent for the frame's plain text, because a cyan
line on a purple card is two palettes arguing.

**It carries no buttons, and its cross or a tap around it closes it.** It had a SELL and a
KEEP, and both were wrong here: KEEP decided nothing (a close button wearing a
verb) and SELL turned a page of the collection into a till. Doubles are traded
in the shop, in one gesture, and the reveal card still offers the one that just
landed. With no button left there is no target to miss.

**The rarity is a badge, not a caption**, everywhere this layer prints one: a
pill with a pip either side, lit by how far up the ladder it is — flat and quiet
for a common, plated and breathing for a legendary. Its four colours are the one
thing in this layer that does *not* move with the SKIN (`--rar-0…3` on `#frame`):
grey → blue → purple → gold is a ladder the player reads as a ladder, and a game
whose accent happened to be gold would flatten rare against legendary. Same
reasoning as `Pop.text`, where the colour is data and the rest is style.

### The three boxes, and the badge

The boxes are painted — `assets/image/shell/gift-{close,open}-NN.webp`, red,
blue and green, cut out of two sheets the shell owns (`docs/ASSETS.md`, *the
shell's own artwork*). The pick is one cut between two frames rather than a lid
lifted by a transform: the open picture has its own lid, its own ribbons flying
and its own light coming out of it, so animating the closed one would be a
worse version of a thing the artwork already does. The two frames land 180 ms
apart **under a white flash that covers the cut** — a straight swap reads as a
glitch, a swap inside a flash reads as the box bursting — and a sunburst is
thrown out from behind the lid at the same moment. The two boxes not picked
fade; what was in them is never shown.

What the box paid then arrives inside a **badge**: a sunburst turning behind the
reward and a ring around it, in the reward's own colour — gold for coins, the
accent for a ticket, green for xp, and for a sticker the rarity the album
already prints under it. A number or an icon on its own lands looking like a
line of a receipt; the badge is the frame that makes it a prize, and it is not a
second piece of artwork — it is the same reward node with a lit backing, so a
sticker, a coin and an xp bolt all land inside one shape.

A build carrying none of the shell's artwork falls back to the CSS boxes this
ceremony was made of before the painting arrived: three coloured nodes with a
lid and a bow, and a lid that lifts.

**Three boxes that are not the same box.** They were identical but for a
colour, bobbing on one keyframe with two delays, under a line reading *three
gifts, one choice* — which is one object printed three times with a caption
describing it, and a choice between three copies is not a choice. The sentence
is gone (the title says it, and the boxes ARE the instruction), the row took the
width it freed plus the card's own side padding, and each box now has:

| box   | size (art build) | idle                                         |
| ----- | ---------------- | -------------------------------------------- |
| red   | 204 px           | floats, slow and even — 2.6 s                |
| blue  | 174 px           | rocks on its foot, impatient — 1.9 s         |
| green | 190 px           | still, then one thump from inside it — 3.1 s |

They stand on **one floor**, so a taller box is taller and not merely higher up,
and the three periods share no multiple, so they never fall into step.

**It leaks nothing, and it is not a dice roll either.** The differences are
fixed to the POSITION and are the same on every card ever drawn, while the three
rewards are rolled per index and independently — so the big one is not the good
one, the quiet one is not the empty one, and a player who decides otherwise has
invented a superstition rather than read a tell. A box that MOVES ON ITS OWN is
a box with something in it, which is the whole trick; taking that look from the
reward instead would turn the ceremony into a label.

Rarity is per sticker, in the manifest, and it drives two numbers:

| rarity    | drop weight  | a double sells for     |
| --------- | ------------ | ---------------------- |
| common    | 60           | 25 % of a ticket (135) |
| rare      | 25           | 40 % of a ticket (215) |
| epic      | 12           | 60 % of a ticket (325) |
| legendary | *pinned* (3) | 90 % of a ticket (485) |

They are **weights, not percentages**, so a game can add a fifth tier without
redoing the other four. The legendary weight is the one exception: its tier's
share is `bet * legendaryPer` (above), so 3 only ever splits that share between
several legendaries. The figures in brackets are radiam's, whose ticket costs
540: four common doubles buy one draw, and selling doubles is what keeps a dry
streak moving, never an income.

**A double never sells for a ticket.** The sell prices are a SHARE of the game's
own `ticketPrice` (`SELL_SHARE` in `packages/webshell/meta.js`, rounded to 5
above 20 coins and held under the ticket) and not a fixed sum, because the
ticket is priced per game. They were 60 / 110 / 200 / 420 in all thirteen, and
on seven boards — vipera's ticket costs 8 — a pull sold back for up to nine
times what it cost, so the machine paid for itself for ever. Every pull costs at
least one ticket and hands over one sticker, so a price under one ticket closes
that loop at every bet and on the super ticket: a pull sold back now returns
about 30 % of its cost on every board. A manifest may still set `sell`, and
`tools/build/build.mjs` refuses one that reaches the ticket.

### The shop is a shelf of six, and every one of them is priced off the ticket

**What it sells**, in the order of the grid — and a missed day over it while
one can still be caught up, as a tile of the same shelf lying across both
columns (its piece, the day as its tag, its name, its price over the right
column's):

| tile           | what it pays                                                  | price (default, manifest key)                      |
| -------------- | ------------------------------------------------------------- | -------------------------------------------------- |
| ticket         | one draw                                                      | `ticketPrice`                                      |
| super ticket   | one draw on the pinned odds                                   | 15 tickets (`superPrice`)                          |
| mystery gift   | the three-box ceremony: 2–4 tickets, xp or a sticker          | 3 tickets (`giftPrice`)                            |
| xp pack        | 250 xp (`xpPack`)                                             | 2 × what 250 xp pay in coins at the player's level |
| double coins   | the next round that pays any coins pays twice                 | a fifth of a ticket (`boostPrice`)                 |
| double xp      | the next three rounds that pay any xp pay twice               | a fifth of a ticket (`boostPrice`)                 |
| **missed day** | exactly what that day of the road would have paid, ×5 starred | 60 % of the day's average worth                    |

**The xp pack's price follows the level**, and it is the one price that
moves. A round pays xp flat and coins times the level, so a flat price would
get cheaper with every level bought and buying the climb would soon beat
playing it. At the round's own rate, times two, a coin turned into xp is always
worth half what the round it came from paid in xp.

**The boosts are counted in rounds, never in minutes** — a timer is the one
thing section 9 refuses. A round spends one only when it has something to
double (`takeBoost`), so a round that paid nothing does not eat a purchase;
buying one while it runs adds rounds rather than stacking the multiplier. The
coin boost is a fourth term of the sum the end screen writes out
(`+12 × Lv 2 × 🔥2 = +48`); the xp boost has no line on that screen, so a
`Notify` says it was used and how many rounds it has left. Their price is fixed
while what they pay grows with the level: a boost is a bet on the player's own
lever.

**The mystery gift never pays coins** (`mysteryReward`) — coins bought with
coins is a slot machine with a bow on it — and every box is worth about its
price: tickets around the three it costs, a sticker drawn at a three-ticket
bet, xp at the pack's own rate capped at four packs (pawko's ticket is priced
far above its xp, and an uncapped box handed a season of levels over). Where
that rate makes the xp not worth half a pack, the box pays tickets instead.
The ad that multiplies a gift is not offered on one: the price was paid.

**A missed day is caught up for a week** (`catchDays`), from its own card on
the road or from the shop, and it pays what it would have: the same kind, the
same ladder, the three boxes on a gift day. Its price is a share of the day's
AVERAGE worth at this game's rates (`dayValue`), never of the roll, so the size
a day keeps secret stays secret; and opening the game on the day stays free, so
a catch-up is always the worse of the two deals. It writes the day into the
claimed list and nothing else — `d` is today's gate and `k`/`r` the last claim,
and a day bought back a week late is neither.

**A tile is one column**: the piece on its own light (the halo a village lays
under a door, in the tone of the thing sold — the ticket's blue, the super's
gold, the xp's green), the name, what the player holds of it, and the
price pinned to the foot so two tiles side by side line their buttons
up. The piece breathes, out of phase with its neighbour; it is the only moving
thing on a tile. **A tile carries no sentence**: the shelf is read by its
pieces, names and prices, and what a product does is written once, large, on
its card. The figure on its corner (`×2`, `+250`, `?`) is what tells two
twins apart. A tile the wallet cannot pay is dimmed, not hidden — what the
coins will buy next is the reason to go and earn them.

**There is no "not enough coins" line.** The price is on the button, the wallet
is one row above it, and a card that tells the player off for being poor says
nothing those two numbers do not. The dead button is the whole message.

**Selling doubles is a transfer, so it is the cascade.** It used to print a
`+280 coins` pill in the callout layer, which is the wrong half of the point:
the money is not a message, it is a number in a chip two inches away. The coins
fly out of the button that was tapped and into the chip that counts them — the
same `Meta.fx` the end screen uses, `burst` and all.

**Only the collection chip is a door here.** Both chips are doors everywhere else in
this layer, and on the shop the coin one has nowhere to go: its door is the
screen it is standing on. So the blue one opens the album, which is where a
ticket is spent, and the gold one is an inert `div` — a button that does nothing
is a tap the player learns to stop making. Which chip is a door is the SCREEN's
business (`opts.doors`: `true` · `"shop"` · `"album"` · nothing at all).

**The doubles are ONE BUTTON under the shelf**, set apart from it: up to four
of the stickers it sells fanned one over the next with no frame, then SELL N
DOUBLES (the copies it sells) and the macaron — no card and no heading around
it, and the six tiles are compact enough that the shelf and the sale stand on
one page of the sheet without a scroll. **A tile is a door**: a tap anywhere
but its price opens the product as a card — the piece at full size, the
sentence the tile leaves out, set large, and the same price. **A player
with no doubles gets no button**, and a player with no missed day no catch-up
card. An empty frame explaining its own emptiness is a product
on a shelf that has none, and it is the first thing a new player sees here.

**A purchase is two movements and the shop used to show neither.** Tapping BUY
rewrote two numbers in a header: the money left without being seen to leave and
the ticket arrived without arriving. Now the price is taken **off the coin
chip** — a red `-250` falling from where the money is, and the figure running
down to what is left — and the ticket is thrown from the button into the chip
that holds it, at reward size, landing on a `+🎟` and a count.

**Stacking is the point.** Five taps are five labels, five tickets in the air
and two counters being retargeted under them: nothing queues and nothing waits
its turn. Three things make that work rather than smear —

- `countTo` is **interruptible**: a second call takes over from where the first
  one had got to, not from the figure it was handed, so the number never jumps
  backwards between taps;
- a chip that is counting **owns its own text** (`mtRun`), so the repaint every
  purchase triggers cannot write the final figure over a count in progress —
  and the ticket chip is *held* at what the player last saw until its ticket
  lands, or the count would have nothing left to pay for;
- every label and every launch is **jittered**, because five identical figures
  drawn on one point read as one smeared number.

The rect the ticket is thrown from is measured **before** the transaction:
paying moves the wallet, every wallet repaints its screen, and the button is
one of the nodes that repaint replaces — a detached node measures zero.

______________________________________________________________________

## 3b. The gallery — what the coins are for once the album is full

The chain of this layer ends on the stickers: the gifts pay xp, coins or a
sticker, the xp is the rate the coins are paid at, and the coins buy the
tickets that pull the machine. Once the album reads 20/20 the wallet has
nothing left to want. **The gallery is the second thing to fill**, and it is
the album's second tab (`MACHINE` · `GALLERY`).

**It is made of what every game already ships**, and nothing is drawn for it:
the game's scenes (the plain one, then one per band of the climb), the
village's ground, the desk's wide scene, and the character in its three moods
— sad, neutral, happy — standing on the game's own scene with its VISIBLE
body centred both ways: the casts are cut to different shapes and margins
(373×560, 460×383, a body that fills 69 % of its file…), so the box of its
opaque pixels is measured once and that box is centred, never the file. Six paintings on a game with one scene, ten or eleven on a
game with a scene per band. They fill **in that order, one at a time**, and a
painting not reached yet is shown under its pieces with a padlock: the shape
of what is coming is the reason to go on.

**Every painting is cut into puzzle pieces bought one at a time.** The cut is
GENERATED, never drawn: a grid per painting — the one nearest to an even share
of ninety pieces (3×5 on a game with six paintings, 2×4 on one with ten or
eleven, swapped for the 16:9 desk scene) — and a knob on every inner edge,
its side drawn from a generator seeded on the game and the painting, so a
piece has the same shape every visit. The order the pieces land in is the same
generator's shuffle, so a painting fills from everywhere at once. The save
holds **one count** (`g` in `meta:<slug>`); which cell the n-th piece fills is
worked out, never stored.

**A missing piece shows nothing of the painting.** Its cell is the empty tray,
opaque — a hatched slate, since a dark veil beside a dark painting is no
difference at all — with the cut drawn faintly on it, and the owned pieces
stand off it on a light rim over a shadow (`paintingSvg` in
`packages/webshell/album.js`: a seam is drawn by what it parts, two pieces
owned, two missing, or one of each).

### The price follows the climb

A piece is priced so that the gallery fills **at the pace of the map**:

```
price = legible(galleryRounds × roundCoins × level × album × ahead)
album = 0.5 + 0.5 × stickers owned / 20
ahead = 2^(8 × (pieces% − 0.85 × stars%)), held between 0.5 and 8
```

- **the level** multiplies the coins of a round, so it multiplies the price
  too: a piece costs the same number of rounds at level 2 and at level 12;
- **the album** halves the price while the machine still has stickers to give
  and takes its share of the coins — full price once it is done and the
  gallery is the only thing left to buy;
- **ahead** is how far the gallery stands from the board. Behind it, a piece
  is down to half price; ahead of it, the price doubles every 12 % of the
  gallery, up to eight times. The 0.85 keeps the gallery a step behind the
  board, so its last pieces are the map's to give. When the price is more than
  half again over par, the page says what lowers it — *win stars on the map to
  bring the price down* — because a price that moves for a reason the player is
  never told reads as a cheat.

**The perfect 90/90 hands over every piece still missing**, at once, with a
notice (`sweep`, beside the shiny sticker it already pays). A player who
reaches the end of the board reaches the end of the gallery with it.

**A farmer gets there too, slowly.** A player who replays the same levels
without winning a star pays up to eight times par — about twelve rounds a
piece once the album is full — and still fills the gallery. That is a player
playing, which is the point; the ceiling only keeps the paintings from running
away from the board for everyone else.

`node tools/lab/sim-economy.mjs --gallery` is the model it was tuned on: a
CLIMBER who plays the thirty levels and then replays what is not perfect, and a
FARMER who replays the first ten for ever, both spending half their coins on
the machine until it is done and the rest on pieces. `--steep`, `--pace`,
`--cap` and `--replay` move the model; the defaults are what ships. Under a ×4
ceiling a slow climber's gallery ran ten points ahead of the board by the
second hour — once the machine is done, coins pile up faster than the last
stars come — which is why it is eight.

**The frame opens the same viewer**, finished or not, and the mark in its
corner says so: every painting REACHED is a page, sized from the frame it is
given (a portrait one runs to the gutters, the desk's scene to the full
width), a finished one with no seam left on it and the one being filled with
its holes. The paintings not reached yet stay under their padlock on the page
below — at full size a locked painting would be the painting, seen through
its pieces. Closing the viewer leaves the gallery on the painting it was
closed on.

______________________________________________________________________

## 3c. The tower — the one thing with no end

The stickers are twenty and the gallery is ninety pieces: both finish. **The
tower is what a wallet is for after that**, and it is the album's third tab on
every game of the meta layer. **The art is the declaration**: a game has the
tower once `assets/image/tower/<slug>/tower.json` is published
(`node tools/lab/tower-art.mjs <slug>`, done for all of them), and the builder
sets `web.meta.tower` for the page (`resolveTower`, `tools/build/build.mjs`) —
a manifest writes `"tower": false` to leave a game out, or an object to retune
it. The
door to this room is then worded **Collection** rather than Album, since it
holds more than stickers. `packages/webshell/tower.js` is the page; album.js
only lends it the sheet, the tab and the pills of the header.

**The forge is LOADED, then STARTED, and it throws out ONE brick.** Rough (it
leans, it bellies, it has lost its corners), cut, or polished (flat, the one
that stacks) — and now and then a slippery one. Three controls under the
stage: coins in, a ticket in (each a "+" and its price), and the one that
starts the forge. What goes in is paid as it goes in and kept in the save
(`tw.k`) until the forge is started, so a load is never lost with the tab.

**The more it is fed, the better the brick is likely to be, and the GAUGE is
all the player is told.** A half dial over the forge's hopper, red to green,
whose needle climbs with the load and never holds still: it swings ±18° of the
dial's 180° on two rhythms that do not come back into step, because it reads a
chance and not a promise. No figure is shown. The load is counted in points —
one for an insertion of coins, `full` (8) for a forge that takes nothing more
— and the odds are read off the line through three rows:

| the load                | rough | cut  | polished | a rough or cut one comes out slippery |
| ----------------------- | ----- | ---- | -------- | ------------------------------------- |
| one insertion of coins  | 55 %  | 35 % | 10 %     | 25 % / 10 %                           |
| half a forge (`mid`, 4) | 10 %  | 40 % | 50 %     | 25 % / 10 %                           |
| a full forge (8 points) | 0 %   | 15 % | 85 %     | 25 % / 10 %                           |

One insertion of coins costs **one reference round at the player's own level**
(`coinRounds`, off `roundCoins` like every price of this layer), so it is the
same effort at level 2 and at level 12.

**A ticket is worth at the forge what its coins are.** The shop sells a ticket
for twenty reference rounds at level 3, whatever the player's level, so the
load a ticket brings is its price over the price of an insertion, read at the
player's level (`ticketLoad`, tower.js): it fills the forge up to level 7, and
from there it is 60 / level points — 6 at level 10, 4 at level 15. It was a
flat four points, which twenty rounds of coins bought five times over at level
3: the same gap in every game, since both prices come off the same round.
Under level 8 a ticket cannot bring more than a full forge — the most one
brick takes — so it is the dear way in there (×7.5 at level 1, ×1.25 at level
6), which is where a ticket belongs in the machine anyway. `ticketWorth` pins
a flat figure for one game.

`web.meta.tower` may be an object that moves any of it: `coinRounds`,
`coinOdds`, `midOdds`, `fullOdds`, `mid`, `full`, `ticketWorth`, `slip`,
`giftShare`.

**`node tools/lab/sim-economy.mjs --tower` is the check**, for every game: an
insertion at six player levels, the points a ticket brings there and how many
times dearer they are by ticket than by coins, what a gift's brick is worth
against its box, and what twenty minutes and two hours of play forge. It
exits non-zero on a fault — an insertion off one round by more than the
rounding, a ticket whose points are not worth its coins once it no longer
fills the forge, a brick worth more than its box. Every game reads the same
but for the rounding of a price: about seven full forges in twenty minutes and
twenty-four in two hours if everything earned went in.

**The tower is stacked by hand and nothing glues it.** A forged brick lands in
the basket; the player carries it onto the plinth with a finger or the mouse —
held by its centre it keeps its angle, held by a corner it hangs from it — and
any brick of the tower is taken the same way. A brick that falls goes back to
the basket: it is never lost. The height that counts is the one that holds
still, and the record is kept when the tower falls. There is no cement: the
first trial had one, and a tower frozen floor by floor was a tower nobody
could lose.

The physics is a small solver of its own (convex polygons, sequential
impulses), and **a brick's polygon is read off its own picture**, so what is
seen is what stacks. The state is one field of the save, `tw` — the basket,
the tower as it last stood still, the record, the bricks forged — written when
the tower comes to rest and never while a brick is in the hand.

**Its art is the one thing of this layer made for it**: sixteen bricks, a
plinth, a forge and a background, all painted from the side, in
`assets/image/tower/<slug>/` with `tower.json` beside them. It is tried and
cut in `lab/forge-tower.html` and published by
`node tools/lab/tower-art.mjs <slug>`; the builder ships it as
`CONFIG.towerArt` to a game that declares the tower, and to no other.

**The background is painted in the tower's own canvas** (`drawGround`), never
as a CSS layer: moved by a transform or by its `background-position`, it was
re-rastered in tiles on every frame the camera climbs (about 1100 tiles for one
brick carried up, 9 now), and a phone shows those tiles late behind the brick.

**The stage goes full screen.** The first of the two controls in its corner
lifts the stage — the tower and its basket, four slots wide there — over the
whole frame, as a card of the shell with no plate: the cross in the frame's
corner and ESCAPE put it back in the sheet. The forge and its gauge stay
behind; it is fed from the sheet. The second control is the whole tower in the
stage, as before. **The tab's picture is three of the game's own bricks,
stacked** (`TW.tabIcon()`, handed to the sheet as the tab's `pic`), where the
other two tabs wear a piece of the shell.

**The gifts pay bricks too.** On a game with a tower, a brick is one of the
outcomes of every random gift — the map's chests (the casual board's gift
houses and treasures), the daily road's gift days, the three-star boxes and
the shop's mystery gift: `randomReward` and `mysteryReward` hand one over 15 %
of the time (`giftShare` in `web.meta.tower`), the other outcomes scaled down
in proportion. **It is forged on what its box is worth, in tickets**: half a
ticket for a plain gift, whose coins average that, one for a rich one (the
three-star bonus, a starred day, a treasure), three for the mystery gift,
which costs three — turned into points at the rate a ticket is worth at the
forge and capped at a full forge. So a brick is a full forge under level 4
from any box, and its load then follows the ticket down (a plain gift's is 5
points at level 6, 3 at level 10); the price of a missed day counts it at the
coins that load costs. **The mystery gift is paid for, so it only hands a
brick over where a full forge is worth half its price** (level 12 and up with
the default rates), the rule its xp already follows. It is a reward of the layer like the others
(`{ kind: "brick", n }`, where `n` names the cut of the sheet and its mirror,
like a sticker's index names the sticker): it is never multiplied and never
written as a figure, its badge wears its tier on the rarity ladder (rough and
slippery common, cut rare, polished epic), and it lands in the basket — the
collection's chip is where it flies (`TW.draw` / `TW.give`).

Not there yet: a comparison between players (no board is online) and a page of
the guide.

______________________________________________________________________

## 4. The daily road

**A line of the title screen's menu, between the map and the collection.** Not a
banner over the title: the top of that screen belongs to the logotype and the
painted scene, and a strip parked there is a second thing competing with the one
thing that sells the game. Down here it reads as what it is — a place to go,
like the two lines it sits between — and it is within a thumb's reach of them.

**Where the game has a VILLAGE the road is a BUILDING instead**: the title screen
is a splash with no menu on it ([docs/VIEWS.md](VIEWS.md)), and the hub is where
every door of this shell stands. That door opens **the strip itself, as a card
over the hub** (`DL.openRoad()`), and the tap on a day inside it is the tap the
road has always answered — pay it, say it was already collected, or say it was
missed — so nothing of what follows changes.

It opens the ROAD and not today's reward for the reason the road exists at all:
a door straight to the gift showed the player none of the week, none of where
they are inside it and none of what tomorrow pays, on the one game shape that
has a building dedicated to them. `DL.openToday()` is still what that door did
before, and it is the fallback for a build with no card system to open one on.
Every game that ships a village today is in that case.

**The road is the calendar, and it only ever counts up.** Day 7 is followed by
day 8, not by day 1: the first day the strip was seen is day one and every day
since has its own node, opened or not. It used to be a run of seven that wrapped,
and a missed day threw the player back to the first cell — so the road forgot a
fortnight of coming back because of one Sunday. Now **a day nobody opened stays
where it was**, behind them, drained of its colour and struck through, still
showing what it would have paid. The punishment in this layer is still only ever
the absence of a reward and never the loss of one — but now the player can SEE
the one they walked past, which is the only thing on this strip that argues for
opening a day on the day it opens.

Seven is still the **week**: every seventh day is the starred one, and what it
starred is below.

### The ladder — what each day pays, printed on the road

Every day ahead used to wear a **question mark**, which said the same nothing
seven times over. Now it wears the thing it will hand across, and the only
mystery left is **how much** of it:

| day of the week | pays                                 |
| --------------- | ------------------------------------ |
| 1               | experience                           |
| 2               | coins                                |
| 3               | a ticket                             |
| 4               | experience                           |
| 5               | coins                                |
| 6               | a gift — the three boxes             |
| 7               | **a starred gift — ×5 on all three** |

It is meant to be read as a ladder, because a player who can see Saturday from
Tuesday has a reason to be there on Saturday and that is the entire job of this
strip. What is promised is the KIND; what is kept back is the size, and the size
grows across the week on its own (`Meta.dayReward` scales it by the day) so the
sixth day's coins are worth more than the first's without the road printing
either figure.

The three small days open the prize card **straight onto their reward** — a
choice between three things that are all the same thing is not a choice. The two
gift days open the three boxes, and the starred one multiplies all three rolls
by five **before a box is drawn**, like every other number in this layer: a
multiplier applied after the tap would be a figure decided while the player
watched. A sticker is re-rolled rather than multiplied — five copies of one
picture is not five times a prize.

The ladder is `LADDER` in `packages/webshell/daily.js`, one line, and the road
reads the kinds straight off it.

### The road has no ends

What is drawn is not a week from a left edge to a right one. **Today sits in
the second column**, every day still to come is laid out to its right — past the
seventh and into the week after — and the road is **cut by the frame at both
sides**. A week drawn edge to edge is a thing with an end, and the end is three
days away; a road cut by the frame is a thing that carries on, and what the
player reads off it is how much is still ahead.

The second column and not the first, because of **the one node to its left**:
that node keeps the gift the last claim actually paid (see below). A road that
starts on today throws yesterday off the edge the moment it is claimed, and what
it throws away is the only thing on this strip that ever says the gift is worth
taking. Day one is the exception — there is nothing behind it, so it takes the
first column rather than leaving a third of the frame empty; the road then stays
put for one day and starts sliding on the second.

A day passing therefore **slides** the window by exactly one pitch: the past
runs off the left, the future arrives from the right, and nothing is repainted —
the whole track is one `translateX`.

- the rail is **solid and gold behind**, **dotted in front**, with a dot per day;
  the first dot is where the road starts, and the gold ends at today's and not
  one step further
- the days stand **on** the rail, never through it — a road is a line with
  things on it; a line drawn through a row of discs is a progress bar wearing
  beads
- a day still to come wears **its own reward, drained of colour** — it keeps
  the shape, which is what says a ticket is coming on Thursday, and gives up the
  colour, which is what a road of seven lit pictograms was spending to say
  nothing; four coloured icons ahead of today competed with today, and today is
  the only node here a finger is meant to find. The gold star on every seventh
  is the one accent left in front of the player, which is what the eye lands on
  when it looks down the road. One already taken wears a tick —
  except the last one claimed, which wears **what it paid**; one that went by
  unopened keeps its reward, greyed, with its number struck through
- **the painted box is a gift day and nothing else** — days 6 and 7 of each
  week, with the seventh behind a gold star. The starred day is therefore
  visible from day one without being touchable, and it comes back into view
  seven days later, which is what says the week comes round even though the
  numbering does not.
- the window is a window at **both ends**: two days are kept behind today and
  ten ahead, and the rest are let go. A road that only ever appended was fine
  while it wrapped every seven days and is a slow leak now that it counts to
  four hundred.

### The last gift stays in view

The day the last claim landed on does not wear a tick — it wears the reward
itself, greyed: the sticker's own picture, or the coin / ticket / xp pictogram.
It is a **receipt**, and it sits beside the box about to be opened because that
is what makes the box worth opening. The strip has exactly one of these at a
time: the reward is saved next to the day in `meta:<slug>`'s daily block (`r`
beside `d` and `k`, written on the way out of the card, which is the first
moment it is known), and once the run wraps past it the day is ahead of today
again and the node drops it on its own.

### Every day answers

Each day is its own button, and which of three answers it gives is the only
thing its position on the road decides. A day a finger lands on that does
nothing reads as a broken control, and the road is nothing *but* days a finger
can reach.

| the day tapped | what opens                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| today          | the map, then the reward (the boxes on a gift day)                                                      |
| ahead          | **NEXT GIFT** — what it will hand over, at full size and padlocked, named, and how many days away it is |
| behind, opened | **ALREADY COLLECTED** — the reward it paid, greyed, and the figure. No sentence.                        |
| behind, missed | **MISSED** — what it would have paid, greyed, and that it does not come back                            |

The locked card names the reward and **never the amount**: the answer to *what
is in there* is a ticket, and the answer to *how many* is the reason to be there
when it opens. A starred day says `×5` in the same line, because "a gift" and "a
gift worth five of them" are not the same promise and the road can only draw one
star. A day behind that is older than the one remembered shows a tick and says
it is behind the player — saying more would be inventing a reward nobody stored.

**The collected card carries no sentence.** "Already collected", the thing
itself greyed out and the figure it paid are three readings of the same fact;
a fourth line saying the next gift is tomorrow is the road's own job, and the
road is one tap behind the card. The line survives only where there is nothing
else on the card — a day taken before the save started remembering what it
paid, which is a title and a tick.

Only today's is in the **tab order**. Seventeen keyboard stops between two menu
lines is a menu nobody can walk down, so the rest carry `tabindex="-1"`: reachable
by finger, skipped by the tab key.

### Collecting moves the reward, visibly

A card that pays and then closes leaves the player to find the number that
moved. The wallet is behind a blur while they read the reward, and by the time
it is legible again it has already changed — so **the reward itself flies out of
the card and into the chip that holds it**, and the chip counts up when it
lands.

**One engine does all of it: `Meta.fx`.** Every screen that pays, charges or
hands something over calls it, and nothing else in this front end animates a
chip. There used to be four near-copies of the same twenty lines — the end
screen's coin cascade, the reward card's token, the shop's purchase and the
shop's price — each with its own idea of when the chip should be held back,
when it should count and whether the figure was written over it. Four copies is
four places a fix lands in three of.

```js
Meta.fx({
  kind,    // which chip, and what flies: coins | ticket | super | xp | sticker
  n,       // what moved, SIGNED: -250 charged, +280 earned
  from,    // a node or a rect the pieces leave; without one nothing flies
  rw,      // a reward object to draw instead of the kind's own piece
  before,  // what the chip READ before the state moved (default: save - n)
  burst,   // eighteen pieces instead of one, counting THROUGH the cascade
  big,     // the single piece arrives at reward size
  tag,     // write the figure over the chip on the landing (default: on)
  spread,  // scatter the figure and the launch — for a spree
  done
})
```

`flyReward`, `spendFx` and `buyFx` are three named shorthands over it and carry
no behaviour of their own — a call site reads better saying what it is doing
than filling in a bag of options.

**A rect is as good as a node for `from`,** and for a card it is better: the
card is already closing when this runs and a closing card is mid-transform, so
the caller measures first and closes second. The same trap catches any screen
that repaints on the transaction — the shop's buy and sell buttons are both
replaced by the repaint their own click triggers, so both measure first.

| reward  | where it lands                                                 |
| ------- | -------------------------------------------------------------- |
| coins   | the coins chip, counting up                                    |
| ticket  | the collection chip, `+N` and the ticket written over it       |
| super   | the collection chip, `+N` and the super ticket written over it |
| xp      | the level bar, filling — and `+N` printed under it             |
| sticker | the collection chip — the album's own door                     |

The band counts no ticket: the collection chip holds the album's count and
nothing else. The tickets, the super tickets and the rounds left on both boosts
are counted in the header of the shop (four pills) and of the album (the two
tickets) — `paintStock` in `packages/webshell/album.js`.

**Every landing writes its figure.** The reward-card path used to turn the tag
off, on the grounds that the card had already said the amount twice — but the
card is GONE by then: collecting closes it and the piece takes 620 ms to land,
so what the figure would have overlapped stopped existing 400 ms earlier. What
was left was a chip climbing on its own, which is the one thing this layer
exists to stop. A **sticker** is the exception and keeps it off: its `n` is an
index, not an amount, so the tag could only ever read `+`.

The count is the point, and it is why the figure is **held back**. `grant()`
already ran at the reveal (the sticker has to be owned for the card to know
whether to say NEW or DOUBLE), so the chip behind the blur is showing the new
number before the player ever sees it. The flight puts it back to what it was —
invisibly, under the card — and counts it up on the landing. Nothing about the
state is a lie; only the reading of it waits.

**XP is held the same way, and it is the BAR that holds it.** Its chip has no
number, but it has a width, and a width that moved behind a blurred card moved
where nobody was looking — so the bar is put back to where the player last saw
it (without a transition: the rewind itself must not be seen while the card
fades out) and runs on the landing. The amount is printed **under the bar** as
it goes, because a bar says how far along the player is and never how much just
arrived: a coin chip counts up in front of its figure, this one has no figure
to count.

**A level crossed is played in two.** The honest width goes backwards there,
and a bar that jumps back reads as a loss — so it runs to the end of the level
it was in, resets to nothing without a transition, and starts again at the new
one. Measured: held at 0 for the 620 ms of the flight, 0 → full over ~440 ms
still reading LV 1, then LV 2 from nothing to the remainder.

**One object flies, or eighteen, and the difference is the question.** A
*transfer* being read — a score becoming coins, a shelf of doubles becoming
coins — is the cascade, and the chip counts THROUGH it because the eighteen
pieces are the reading. One thing changing hands is one piece, and the number
it is worth belongs to the moment it arrives; one thing is what
the card just showed. The target is taken off whichever wallet is actually on
screen — the band holds two, the standing one and the end screen's transient
one, and only one of them is up at a time — so a measured rect is the test. A
screen with no wallet at all skips the flight rather than inventing a
destination.

### A reward card is dismissed by tapping it, and carries no button

Anywhere on the card, and **there is no collect button at all**. Collecting is
not a decision — `grant()` ran before the card was drawn, so the reward is
already the player's — and a pill at the foot of it is a step asked for
nothing, with a thumb that misses it reading as a card that will not close. One
small line says what the tap does (*tap to collect*), ENTER, SPACE and ESCAPE
do the same thing for a keyboard, and the target is the whole card.

The card is one object saying one thing and there is one way out of it, so
asking a thumb to find a pill at the bottom of it is asking for a precision the
moment does not deserve.

Two exceptions. **The three boxes do not dismiss**: a tap ON a box opens that
box, and a tap anywhere else — the card, around it, the end screen — has the
game open one of the three at random (`besideTap`, deaf for the first half
second while the boxes land). A player who answered the boxes the way every
other card is answered got no reply and took the game for stuck; a choice
made is never overridden, a choice not made is made for them. And the
rewarded ad does not dismiss either (it has a countdown): a tap must never
stand in for THAT choice. A real control inside a card — WATCH
AN AD — keeps its own click and is never what a thumb lands on by missing; the
one card that still shows a pair of buttons is the one offering it, because
refusing an offer is a real answer and needs a control beside the one it
refuses.

### The title names the gift, and the figure is plated

The card's heading is the CALLER's word for it — the daily road passes *Daily
gift*, so the eyebrow over it drops the same words and keeps only what the
title does not say: which day of the run this is. A line
repeating the title over the title is one word said twice.

What the gift PAID is set in gold with a light sweeping across it
(`.mt-rw-name.shine`). In the same white as every other caption in this layer
the figure reads as a line of a receipt under the picture, and the figure is
the prize. The plating is a treatment and not information — the reward's own
colour is still the ring's, which is where a kind is read.

### It carries no words

Not a title, not a note, not a state line. It sits between two lines of a menu,
and a heading over it would read as a third entry; the gift box lit on a dotted
road says *daily gift* without one. Every word it might have carried is in the
card the tap opens, as an **eyebrow** over the title — what this is, which day
of the run it is. There is room for them
there, and a player is already reading.

### It plays where a wallet is on screen

Because the gift pays into the **wallet**, and the title screen is the one
surface that carries no band: it is the game's front door, and a front door
sells the game rather than counting the money. A reward granted there lands on a
number the player cannot see, so the coins fly out of the box into nothing.

**On a village that screen is the hub itself.** The band is over it, the road
was a card standing on it, and the player asked for the gift from there — so
nothing is navigated: the road card steps aside and the boxes take its place.

**Without one**, the strip is a line of the title menu and one tap does what
PLAY does: the boxes open over the level map, which is the first screen that
shows what they paid.

### The day, and the dev machine

The day is **the device's own**, in its own timezone, as a plain `YYYY-MM-DD`.
There is no server and there is nothing to defend: a player who moves their
clock to claim twice has cheated themselves out of a sticker's worth of
anticipation, which is the whole stake.

**On a dev machine the day is moved by hand.** A ceremony that fires once
every twenty-four hours takes a week to look at seven times, so the day is read
off the shell's clock (`W.Dev.now()`, `meta.js`) rather than the machine's, and
on `localhost` or a LAN address the **DEV view** moves that clock a step at a
time ([VIEWS.md](VIEWS.md)): a day forward is the next cell of the road, a day
skipped is a missed one, exactly as a player walks it. The road's card itself
is one row of that view's events. A deployed site — whose hostname is none of
those — runs on the real clock.

______________________________________________________________________

## 5. The end screen — the score becomes something owned

A score is an abstraction until the player owns it, so the end screen converts
it in the open: **the score stays** — it is the number the player just spent a
round making — and what it is worth is written under it in the coin's own gold.

**It is written as the sum and not as the total**: `+14 × Lv 3 = +42`, in three
beats about a third of a second apart, because the level in the middle is the
one term the player owns and a total hides it. The multiplier is written at
level 1 too — that is the only place a player ever learns the lever is there.

Eighteen coins then fly out of *that* line and into the wallet, which counts up
by exactly what the line said; the line fades as they leave, and the same figure
is written once more **under the coin chip itself** when the last one lands — on
the chip that was paid and not on the wallet's edge, which is the collection
chip and the one number the round never moved. Three readings of one number, none of
them arithmetic to trust.

(It used to be the SCORE that drained to zero. It read beautifully and it cost
the player the one number the round was about: by the time the wallet had
finished counting, nothing on the screen said what the run was worth.)

**The wallet is only there while it is being paid.** On the map, the album and
the shop the two chips are furniture — they are what the screen is about. On the
end screen they are not: the player is reading a score, and a coin chip parked
in the corner before a single coin has left says nothing while holding a corner
of the frame for the whole reveal. So that one wallet is built `transient`
(`Meta.wallet`, `opts.transient`): every chip is in the layout — a flight is
aimed at its rect and needs one — and veiled, `fx` lifts the veil off the chip
it is about to pay into on its way in and puts it back a beat after the figure
over it has been read. A chip therefore arrives with its own cascade, counts,
writes its figure and goes; the collection chip is only ever seen on a round
that won a ticket or a sticker, and a round that pays nothing shows an empty corner. The two are
counted, not toggled: a round that pays the same chip twice — the cascade, then
a gift — is put away by the last transfer to finish.

**And the coins are paid BEFORE they are animated**, which is the contract every
other caller of `fx` keeps: a chip counts up to what the save holds, so a payout
still owed counted from its old figure to the same old figure and the wallet was
left reading the round before. `addCoins` runs on the frame the cascade leaves
and `fx` holds the chip back to the figure before it on the next line, so
nothing of the payment is seen ahead of the coins carrying it.

**The column is laid out before the reveal, not during it.** Everything the
motor writes on this screen is in the DOM at full size from the first frame and
only fades in; this layer writes two more things — the conversion under the
score and the offer under the rows — and both used to ARRIVE. That pushed a
column mid-cascade: the stars dropped while they were still slamming in, the
rows moved under a finger, and the buttons landed somewhere other than where
they had been announced. `reserveEnd` opens both slots on the frame the round
ends, empty and at the height they will need — including the conversion line's
fixed 52 px, which holds through its three sizes (34 px arriving, 21 px as the
footnote). **The only thing on the end screen that changes size is the
character**, which is what it is for.

**The player's level is a TAG in that sum**, in the pill the wallet already
writes it in: it is the one term here they own, and as plain text between two
coins it read as a third operand.

**The sum then STAYS, as a footnote under the score.** It used to fade out with
the coins it paid, which put the one lever a player owns — their level, and what
it multiplies — on screen for about a second. It shrinks instead: the glow off,
the gold turned down, `.mt-gain.kept`. And it is read before it is spent — the
figure lands, then a beat of nothing, then the coins leave; 260 ms was the sum
arriving and being emptied in the same breath.

Eighteen coins whatever the score — the cascade is a *reading* of the transfer,
not a count of it. A 40 000-point round would otherwise be four hundred DOM
nodes for the same half-second.

Then, in order: the xp, the ceremony when the round has one (the three-star
bonus and whatever the map now owes the collection, below), and one offer:

- **three stars** on a level's first perfect round → nothing more: the bonus
  is the ceremony, and its ×5 is its own offer. A perfect REPLAY, which the
  bonus skips, gets the one-or-two-star offer instead.
  The offer **arrives with the navigation** and not at the end of the transfer:
  `endRun` runs on the frame the motor would light the map, the replay and the
  arrow (`onReveal`), so the three ways out and the one reason to stay are
  offered together — on a round with a ceremony, at the end of it. Held back until the coins, the stickers and the xp had all landed, it
  appeared seconds after the player had read the row of buttons and decided —
  a fourth control arriving under a thumb already on its way somewhere.

- **one or two stars** → the three boxes *for* an ad, as **one button**:
  ▷ WATCH AN AD 🎁 — the price, the words, then what it pays, with the gift as
  the shell's own PAINTED box rather than a stroked pictogram (a stroked gift
  on a gold button reads as the button's chrome; the thing handed over should
  look like the thing the ceremony opens). It was a gold label beside a button,
  which reads as a claim followed by a price with the claim sitting outside the
  only thing that could be tapped, and the plate that grouped the two is gone
  with it — a pill inside a pill reads as two controls where there is one. It
  stands 22 px clear of the stat rows: the rows are what the run WAS, this asks
  for the next one, and against them it read as a fifth row of the column.

- **no star** → nothing at all. A player who just failed is the last person to
  sell to.

### The three-star bonus opens on the end screen, out of its stars

The boxes were the end screen's last beat once, then a card over the frozen
round in the outro; both were a modal laid over the screen that explained them,
and a good round could open three of them in a row (the bonus, then one card per
sticker the map paid). They are **the end screen's own pieces now**
(`packages/webshell/meta.js`, section 11d):

1. the outro is the slow motion and the gold shine, no word, nothing else;
1. the reveal plays — title, score, stars, rows — and the score becomes coins;
1. **on the cascade's own beat, with no pause, the three stars become the three
   boxes**: each star bursts where it stands and a box lands in its place, the
   tall middle star the tall middle box; the rows give their room to one line —
   *Three-star bonus · tap a box*. Nothing times the pick: a tap on a box
   opens that box, a tap anywhere else on the screen lets the game open one;
1. the box picked opens on confetti and **the row becomes what the round
   paid**: the box's prize in the middle, the map's stickers (a band passed, a
   band passed clean, the board) either side, five across at most; under it one
   row per prize says what it was for, the bonus first, and the bonus row's
   offer is the ×5 for an ad;
1. **the way out lands with the prize** (`release`) — the motor's `onReveal`
   holds the buttons and the SPACE that replays until then — and each prize
   flies into its chip under it.

A round owed stickers but no bonus (a band passed on one or two stars, a
replay) skips the boxes: the stars go straight to the stickers, and the
ordinary offer comes with the way out. The rows hold the height the stat rows
had, so the column does not move under the boxes.

**It is paid once per level**: on the first round that three-stars it
(`firstPerfect`, read in `levels.js` before the round's stars are recorded).
Paid on every perfect round, replaying an easy level for its boxes out-earned
climbing the map. The rewards are rolled before a box is drawn, the stickers
are paid by `sweep` on the frame the end screen opens, and a player who leaves the
screen mid-pick is paid the first box: the level is already recorded as
perfect, and a bonus walked past would be lost for good.

**The ad offer names what it multiplies.** `WIN` beside a ×5 plate was a number
with no noun on it, on a card that pays xp, coins or tickets from one ceremony:
the shouted line is the verb and the thing — `MULTIPLY YOUR COINS` — the plate
finishes the sentence, and `watch an ad` sits under it at the size a price is
read at. There is no play pictogram: it said "this is a video", the line under
it says exactly that in words, and what it cost was 36px of a line that has a
verb, a noun and a plate to fit on it. A sticker is redrawn rather than
multiplied, so that one reads *one more* and wears no plate.

**The way past it is the end screen's own button**, sharing its rule in
`menu.css` rather than restating it: the way on is one control in this front
end, and a player meets it on the reward card and again on the end screen a
beat later.

**The beats it hangs off are the motor's own.** The coins line, the cascade,
the offer and the boxes are four entries of `EndScreen`'s `BEATS`, registered
with `onEndBeat` and played on the motor's clock — the coins line on the
500 ms grid the stars and the rows step on, the cascade after the last row,
the boxes and the offer with it — never against a copy of its timings, which
would drift the first time a game shipped a fifth stat row. What the round
pays is worked out once, when the screen opens (`planEnd`), and a player who
leaves before the cascade is still paid it. `onReveal` is where the way out
lands, and it is held while a box is being picked.

______________________________________________________________________

## 6. The rewarded ad is a stub, and it says so

The web target has no ad SDK at all: `packages/platform/web.js` drops MRAID
outright, because a creative's network has nothing to do with a site. So
`Meta.ad(cb)` plays a placeholder card with a real countdown, a dashed slot and
a line that reads *"No ad network is wired in yet — this is a placeholder."*

Everything around it is finished: the offer, the odds, the ×5, what it
pays. Wiring a network in is **replacing the body of that one function** —
`cb(true)` when the view completed, `cb(false)` when it did not. Nothing else
in the layer moves. See [INDUSTRIALIZATION.md](INDUSTRIALIZATION.md) for where
ads sit in the plan (android first, and only for a game that earned it).

______________________________________________________________________

## 7. The files

Six files, and the **order they load in is the contract**, because each one
publishes the handle the next reads:

| file                          | publishes                            | what it is                                                  |
| ----------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| `packages/webshell/view.js`   | `window.__VIEW__` `window.__MODAL__` | what a view is, what a card is, and the stack both live in  |
| `packages/webshell/levels.js` | `window.__LEVELS__`                  | the map, and `bands()` — what a band is worth               |
| `packages/webshell/meta.js`   | `window.__META__`                    | the state, the wallet band, the gift, the ad                |
| `packages/webshell/tower.js`  | `window.__TOWER__`                   | the forge, the basket and the tower (section 3c)            |
| `packages/webshell/album.js`  | `window.__ALBUM__`                   | the collection, the machine, the gallery, the shop          |
| `packages/webshell/daily.js`  | `window.__DAILY__`                   | the daily road: a house of the village, a strip without one |
| `packages/webshell/menu.js`   | —                                    | mounts all five                                             |

`view.css` is loaded **first** because it holds the base every card and every
band of this front end is drawn on, and `meta.css` **after** `levels.css`
because it re-cuts the map: doing that after rather than louder is what keeps
the whole layer free of `!important`.

Three rules hold the shape:

- **The motor knows nothing about any of it.** Everything is read through
  `window.__WEB__`, the same plain list of references the menu and the map use.
  A target adds its own layer; it never patches the motor.

- **The bands belong to the map.** `levels.js` exposes `bands()` and meta.js
  reads it — the alternative was a second file re-deriving `bandOf` and the
  save, which is two places to be wrong about the same thing.

- **The wallet is ONE BAND, and it is the navigation.** The component was
  always one (`Meta.wallet`); the hosts were four — the map's header, the
  album's, the shop's and a layer pinned to the end screen's corner — so the
  same numbers sat in four places and the screens in between showed none of
  them. The band is `#web-hud` now: one node, filled once by `View.hudMount`,
  and **one line, whose order is what the player learns** —
  `⌂ · ⚡ · 1 240 · 3/20 · 12/90 · !`, and each chip is the door to the screen
  it is the number of: home, the ranking, the shop, the collection, the map —
  the collection's chip carrying the sticker count only, since the tickets are
  counted in the shop's and the album's own headers. The order is the order it is read in — the way out
  first, then what is earned by playing, then what is spent, then what those
  two buy, then what the board itself is worth. The row never changes shape, and a chip standing
  on its own screen goes inert rather than missing, so a number never has to be
  found again. The house is the exception: on the bare village it is dropped,
  because it counts nothing and the door it is stands under it. That is what made back arrows unnecessary and then wrong: these
  five are the whole of it. **The house is the only door that is not a number** —
  the rest of the row is what the player owns, this is the way out of wherever
  they own it — and a game with no band keeps a home button in its headers
  instead, so there is always exactly one way home.

  **The collection's count wears the four-leaf clover**, cut from
  `assets/image/master/game-object-sticker.png` and adopted in `SHELL_CUTS` —
  the one piece of that sheet the shell draws, and the only one on it that says
  "a thing worth collecting" without being a star, a coin, a trophy or a
  ticket, all four of which are already a chip of the same band.

  **The count is on the band, and the album has no header left.** That
  screen carried a name and an `x / 20` over a row already saying what the
  player owns: the name is what they tapped to get here, and the count is one
  of those numbers. The height the header was taking goes to the machine, the
  odds and the twenty tiles.

  **The level chip fills the band.** The house sits against the left gutter,
  the counts against the right one, and the level chip stretches its xp bar
  over all the room between them, always open. Its figure (`120 / 350`) is on
  the ranking, which is the screen that reads it properly.
  **The shop is not a title entry**: it is opened from the coins, and from the
  album where a missing sticker is the reason to want a ticket.

  **The band holds a second row**, the end screen's, and the class on the band
  says which is up (`hud-full` against `hud-auto`). It carries three of the
  four — a level, coins and tickets, which are what a round can pay into — and
  each of them holds its place in the layout (every flight aims at their rect)
  while carrying no ink until a cascade lifts it. What the player sees on the
  score screen is a chip that arrives with the reward, writes its figure and
  goes. **The level chip is one of them**: xp was the one reward whose target
  was a bar rather than a `.mt-chip`, so it had nowhere to land and the bar
  moved behind a blurred card. **The title screen carries no band at all** —
  it is the front door, and a front door sells the game rather than counting
  the money.

- **Every card this layer opens is a modal of the view system.** The note, the
  three gift boxes, the prize, the ad and the two sticker reveals were five
  builders that each made their own box, added their own `.on` on the next
  frame and removed themselves on their own timer. They declare what they are
  now — `dismiss` for a tap that puts it away, `esc` for the key, `bed` for the music —
  and `View` owns the scrim, the stack, the fade and the order a key is
  answered in. The class names are unchanged: a card carries `wm-modal` AND
  `mt-modal`, so every rule already written against these cards still finds
  them.

**One motor rule worth knowing about**, because it cost a round of debugging:
`#screen-end > *:not(#confetti):not(.screen-art):not(#eo-char):not(.decor-layer)`
forces `position:relative` on everything the end screen holds, at three ids and
two classes of specificity. An id of your own cannot outweigh it, and that
exclusion list is the *motor's* business. So the end screen's wallet lives in
`#frame` and not in `#screen-end` — which is where a layer over the frame
belongs anyway, and where the band is.

______________________________________________________________________

## 8. Adding a game to it

Two things: a sheet of twenty stickers, and one manifest block.

```bash
# 1. the sheet — one grid of stickers out of the image model
#    assets/image/master/<slug>-object-sticker.png
node tools/lab/cut-objects.mjs <slug>-object-sticker --grid 5x4 --keep-partial --solid 250 --pad 30 --neck
open dist/object/<slug>-sticker.png          # ALWAYS look, then pick the twenty
node tools/lab/cut-objects.mjs <slug>-object-sticker --grid 5x4 --keep-partial --solid 250 --pad 30 --neck \
  --adopt 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 --seq
node tools/lab/encode-art.mjs <slug>
```

**A sheet of twenty stickers is rarely twenty objects.** Six of the thirteen
came back with twenty-one, twenty-two, twenty-four and twenty-five, because the
model fills the last row with whatever is left over and draws a logotype twice
as wide as a face. So the cut is read, not assumed, and three flags carry it:

- **`--grid`** makes the CELL the identity rather than the blob's area, and it
  takes one column count PER ROW when the rows are not all equal — `--grid 5,5,5,6`. That is not cosmetic: a uniform grid over a six-object row puts two
  stickers in one cell, drops one of them, and the fringe pass then hands the
  loser to the object above as a satellite, which is how blight's witch came
  back with a slime ball glued under her hat. A sheet holding one double-width
  piece (echomaze's logotype, slipdeck's suits) is cut with NO grid instead —
  the grid would saw the wide one in half, and area order is fine when only one
  sheet has to be indexed.
- **`--solid 250`** is where two stickers come apart, and `--neck` is how two
  that still touch are parted (see [ASSETS.md](ASSETS.md#the-sticker-album-slug-stickernnpng):
  the sheets' alpha stops at 252–253, so a bar above 250 eats the outline).
  The history: `--solid 245` was the first answer. These sheets are drawn
  with the pieces overlapping outline on outline, and the default 110 welds
  whole rows together. It also takes **one bar per horizontal band** when the
  sheet's halves disagree — `--solid 253,253,245,245` on arcider, whose six
  faces to a row need nearly 255 and whose neon objects shred above 245 — and
  a bar that high has to be paid for with a wider `--pad` (28 there), because
  what separates two faces is the white outline they touch with and the fringe
  pass is what hands each of them their own back.
- **`--seq`** numbers the adopted roles 01…20 in the order given instead of
  after the cut each one points at. The album reads `sticker01` to `sticker20`
  and a hole in that run is a tile with no picture, so twenty-four cuts minus
  four still has to land on a contiguous twenty.

`--adopt` writes the roles into `art.objects` of `games/<slug>/manifest.json`;
it moves no file, the cuts stay in `assets/image/object/`.

The twenty adopted cuts become `CONFIG.art.sticker01…20`, and they are
**web-only art** (`tools/build/build.mjs`, `WEB_ONLY_STICKER`): ~730 KB of
WebP, ~975 KB of base64, and a playable has no collection to put them in.

```jsonc
// games/<slug>/manifest.json — inside "web", after "levels"
"meta": {
  "coinsPer": 1000,         // points per coin, PER PLAYER LEVEL — 100 or 1000 only
  "roundScore": 9050,       // optional: a reference round's score — default 1.5x the objective a third up
                            // (ticketPrice and xpPer are derived from it, never written)
  "superPrice": 8100,       // the super ticket — default: ticketPrice * 15
  "sell": [135, 215, 325, 485], // a double, by rarity — default: 25/40/60/90 % of the ticket
  "superOdds": [20, 25, 30],// …its rare / epic / legendary, pinned; common takes the rest
  "awards": [1,2,3,4,5,6,7,8,9,10,20,17],   // the twelve milestones, in order
  "more": ["army"],         // optional: the band's fold, below
  "stickers": [
    { "name": "Nice One", "rarity": "common" },
    …twenty of them, in the sheet's own reading order
  ]
}
```

`awards` exists because a sheet's reading order is the painter's: the game's
logotype and its trophy piece are wherever they were drawn, and ninety of
ninety should pay in one of *those* rather than in whatever landed in cell
twelve. Leave it out and the first twelve are used in order. **The coin rate is the one thing that is not a default**, because a point
is worth a different amount in each of the thirteen: vipera's climb tops out at
650 and pawko's at 60 000, and a rate of 1000 over vipera would pay nothing
at all. `coinsPer` is **1000**
when `web.levels.objective.from` is 2 000 or more and **100** otherwise — a
cleared level then always pays at least a couple of coins at level 1, and the
conversion stays "drop the last digits", which is what the end screen shows.
`ticketPrice` and `xpPer` are derived from the reference round ([One unit: the
round](#one-unit-the-round)). `superPrice`, `superOdds`, `sell`, `drop`,
`maxBet`, `luck` and `legendaryPer` all have
defaults — a second game is the two required lines and nothing else, as long as
**one legendary is left out of `awards`** (above).

**`more` is the band's fold**, and the one key here that is not the meta
layer's own figures. A game with more to count than the wallet lists the
layers that fill it, in order, and the band grows ONE chip — a sword, between
the level and the coins (`⌂ · ⚡ xp · ⚔ · coins · …`), the level bar giving up
the room. A mouse unfolds it on hover, a tap pins it open, and each row of the
fold is a door to the screen that prints that figure at full size. A layer
fills its share with `MT.moreAdd(key, { title, rows })` (`meta.js`, section
11b); the chip is there only when the manifest names a key AND that layer
registered it, so a game that declares nothing keeps the row it has, byte for
byte. `army` is the one key today ([docs/ARMY.md](ARMY.md)).

**The names are not translated.** A sticker's name is a proper noun — the title
the artwork was drawn under — and it reads the same on every board, which is
what lets a player say *I got Starstruck* to someone playing in the other
language (`nameOf` in `packages/webshell/meta.js`). Everything around it is
already translated by the shell, so a game that ships an album adds no line to
`web.copy.fr.strings`; `node tools/lab/scan-text.mjs <slug>` still has to read
*fully translated* afterwards.

______________________________________________________________________

## 9. What is deliberately not here

- **No real money.** Everything in the shop is bought with coins the rounds
  paid. IAP is a different conversation and a different file.
- **No timer, no bundle, no offer.** The shop is the sink the coins need in
  order to mean anything, and nothing else: a boost is counted in rounds, a
  catch-up is a day of the road and not a countdown, and no price moves with
  the clock.
- **No energy, no lives, no wall.** Nothing in this layer stops a player from
  playing; every piece of it only pays.
- **No account.** All of it is `Store`, which is localStorage with an in-memory
  fallback — so on itch (a sandboxed iframe where localStorage may throw) a
  collection lasts the session and then forgets. That is a property of the
  destination, not a bug to fix. An online leaderboard and progression are
  still `packages/meta`, phase 5.
