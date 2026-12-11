# TODO — the newrare game factory

What is left, one line per task. [docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md)
holds the reasoning. A task is **removed** once it is verifiably done.

- **MAIN** — a human action: a decision, an account, an upload, a piece of content.
- **AUTO** — a command; no code to write.
- **CODE** — something to develop.

Six scopes are tracked here: **the studio** (the company and the money),
**android**, the **content pass on the games**, **new games** — parked until
the catalogue is live on Google Play — **acquisition** — video and the web
portals — and **the codebase**. Levels, the meta layer and a village ship
on every game; the ad measurement gate is parked, not done.

______________________________________________________________________

## The studio

- [ ] MAIN — **create the company** (in progress). The ad network, the portals'
  payouts and the Play merchant profile are paid to it, so each of them waits
  for its legal identity and its bank account
- [ ] MAIN — **a professional account on an ad network**, the one that pays
  the apps' ads: AdMob first (Families-certified, see *Android* below). The
  portals need none — they pay their own revenue share

______________________________________________________________________

## Android

**The account and the apps are done** (2026-12-08): the 21 games exist in
the Play Console, signed with the studio keystore (one alias per game,
`~/.newrare/signing.properties`), each with a bundle on the internal track,
its listing, its *App content* declarations (audience under 13) and its
category. `make android GAME=<slug>` then
`node tools/publish/play-push.mjs --game=<slug> --bundle` updates one. Closed
testing is set up since 2026-12-09: `chainring` on its own track
`12chainring`, the 20 others on `alpha`, testers the console lists *amis*
and *famille*.

- [ ] MAIN — **from closed testing to production**, one game at a time: send
  each release for review (the user's go every time), collect the testers'
  feedback, then promote to production
- [ ] MAIN — *only if answering from the studio address is ever needed*: the
  support address is a redirection, so it receives but cannot send. Turning it
  into a real OVH mailbox means wiring Gmail's "send mail as" to
  `ssl0.ovh.net:465` — routing it through Gmail's own servers instead fails SPF,
  which is a strict `-all`

**Only if the apps are monetized** — the CMP is a legal requirement:

- [ ] MAIN — ad units linked to each app, once the studio's AdMob account
  exists (*The studio* above)
- [ ] CODE — a TCF-certified CMP (Google UMP) for EEA/UK traffic, and
  `Platform.ads` wired to AdMob through the Capacitor adapter, every request
  tagged child-directed (`tagForChildDirectedTreatment`)
- [ ] MAIN — fill `site/app-ads.txt` with the AdMob publisher record

______________________________________________________________________

## The games — content pass

- [ ] CODE — **an online leaderboard, every game.** Phase 5 of
  `packages/meta`. Until then the ranking view reads the player's own save
  (menu.js, 5a): RECORDS — the summed best score of every level under the
  trophy, the player level, stars, stickers and levels cleared, on one
  screen — and LEVELS, the table of level 0, the thirty and the endless star,
  with a line saying the online board comes in a future update. The site is
  on Vercel, so a Vercel store (Postgres or KV) behind a route under the
  site's own origin keeps the games' zero-external-request rule intact — the
  page hosts the fetch and talks to the iframe by `postMessage`, the game does
  not. Decide the identity model (a name typed once, stored in `Store`) and
  the anti-cheat stance before writing the schema.

______________________________________________________________________

## Acquisition — where the players come from

[docs/MARKETING.md](docs/MARKETING.md) holds the reasoning. In short: Play's
algorithm amplifies traction, it does not create it, so the catalogue only pays
off once something feeds them. Two channels do, and neither needs a budget —
short vertical video, and the web portals that bring their own traffic.

### Video — the discovery channel

The unit of the lottery is the **clip**, not the game: every art direction
is its own content angle. The tooling exists: `tools/video/` and the
`game-video` skill ([docs/VIDEO.md](docs/VIDEO.md)), vipera the validated
model (2026-12-08).

- [ ] MAIN — **link each game's YouTube trailer on Play and itch** — every
  trailer, EN and FR, is on YouTube since 2026-12-11; Play takes a trailer as a
  YouTube link only, and monetisation stays off on it, or Play hides the video
- [ ] MAIN — **TikTok and Shorts, one clip a day** (account open since
  2026-12-10; the arcider and vipera shorts posted on both, 2026-12-11): every
  game has its 30 s short in `dist/video/<slug>/`. The bio links
  `newrare.app/?from=tiktok` once TikTok offers the link field (no business
  switch found on the account; the address is in the bio text meanwhile), and
  `?from=` on every link we post says which post sent the player
  (`site/script.js`). Reels later — one capture, three uploads
- [ ] MAIN — **ten short variants of one game before judging any of them** —
  what is being tested is the clip, not the game (one seed per variant)
- [ ] MAIN — **a cadence and a kill criterion.** A clip is dead at 48 h; one
  that passes earns a second round of variants. Attribute the installs it sent:
  `?from=` on a site link, the Play install referrer on a store link

### Search — the site and its guides

The site writes every page in English (`/…`) and French (`/fr/…`), a guide
page per game (`/guide/<slug>`), a `sitemap.xml` and a `robots.txt`
(`tools/build/build-site.mjs`). Google finds the sitemap through `robots.txt`
on its own, and the site is declared in Google Search Console and Bing
Webmaster Tools (imported from Search Console) since 2026-12-10 — the domain
verified by the OVH TXT record, which stays in the zone.

- [ ] MAIN — **read Search Console and Bing around 2026-12-17**: *Pages* should show
  the 48 URLs indexed (the builds under `/games/` excluded by `noindex`, as
  meant), *Sitemaps* "Success"; then *Performances* for what brings people to
  the guides
- [ ] MAIN — **a share image** for the home and the privacy page: 1200×630,
  the studio's look. Their `og:image` is the 192 px logo today (`headBlock` in
  `build-site.mjs`), which a social network shows as a thumbnail rather than
  a card; the guide pages already share their game's desk scene

### The portals — traffic that is already reachable

Un-parked on 2026-09-18. Finished web builds are an asset here and a
liability on Play: a portal has no listing, no target API deadline, no reviews
to collect and no store graphics to redo per locale. Detail in
[docs/INDUSTRIALIZATION.md](docs/INDUSTRIALIZATION.md), *Web portals*. Live
today: the newrare site, itch, GamePix and CrazyGames (`echomaze`).

- [ ] MAIN — **GamePix: `slipdeck`** is the one game not live there; a support
  request is open. Every other game is published
  (`make gamepix GAME=<slug>`, `packages/platform/gamepix.js`); every change to
  a game is a new upload and a new review there
- [ ] MAIN — **Poki: the first submission, `echomaze`, is under review.**
  [docs/POKI.md](docs/POKI.md) holds the plan and the open questions
  (exclusivity against the site and itch); `packages/platform/poki.js` is the
  adapter. Apply the review notes to the rest in one pass
- [ ] MAIN — **CrazyGames: submit the other games** — `echomaze` passed QA
  (2026-12-11), `arcider` next. Per game: the zip (`make crazygames GAME=<slug>`, `packages/platform/crazygames.js`, SDK v3), the two silent
  previews and three covers already in `dist/video/<slug>/` (all 21 rendered
  2026-12-10, `make video GAME=<slug> FORMAT=crazygames` after a change), the
  form answers in docs/INDUSTRIALIZATION.md (*Web portals*: progress save
  "Data Module", mobile yes, SDK mute yes). Kids-looking content is refused
  there (13+, PEGI 12), the text is judged in a 16:9 iframe down to 907x510,
  and `stratideck` (47.8 MB) misses the 20 MB mobile homepage threshold
- [ ] MAIN — **a game Poki selects leaves the other portals**: Poki's
  exclusive deal covers the open web, so it is taken down from CrazyGames,
  GamePix and the others once Poki confirms
- [ ] CODE — **`Platform.ads`**, one interface over the portals' SDKs (GamePix,
  Poki, CrazyGames) and AdMob: `gameplayStart()` / `gameplayStop()`, the
  interstitial, the rewarded ad. Three adapters now carry their own; factor
  them before a fourth
- [ ] CODE — **`packages/platform/newgrounds.js`** — open access, upload
  immediately, SDK optional. Shakes down an adapter; it is not the traffic
- [ ] MAIN — **more portals, to look at once CrazyGames is live**:
  GameDistribution (syndicates one game to thousands of sites), Coolmath Games
  (curated, a young audience like ours), the alternative Android stores
  (Amazon, Samsung) from the same bundle. Check each one's terms first

______________________________________________________________________

## The codebase

The audit is [docs/AUDIT.md](docs/AUDIT.md) (2026-09-21): every finding with
its `file:line` and its fix. The steps below are its section 5, kept as
separate changes so each can be reviewed on its own.

- [ ] CODE — **a cleanup pass before the acquisition work**: an inventory of
  what is obsolete (one-shot scripts, lab pages whose choice shipped, dead
  code paths such as `web.front: "village"` and the village's light cycle),
  approved by the user, then removed in separate changes
- [ ] CODE — **audit, step 1 — what is left of the servers** (AUDIT 1.1–1.5,
  3.4): `serve-site.mjs` onto `tools/lib/serve.mjs`; numeric validation and
  `\x3c` escaping in `apply-events.mjs` / `apply-text.mjs`; a CSP with
  `frame-ancestors` in `vercel.json`
- [ ] CODE — **audit, step 2 — the byte wins** (AUDIT 2.4, 3.1, 3.2, 3.3):
  a comment strip in `build.mjs` (sources keep theirs; every
  `index.html` regenerates once), `tools/lib/repo.mjs` for `ROOT` / `games()`
  / `manifestOf` / `bumpPatch`, `chrome.mjs` growing `launch` / `connect` /
  `openPage` / `evaluate` so the eleven copies go (the end screen's three
  clips already moved into the shell, the house sound kit)
- [ ] CODE — **audit, step 3 — one motor + skins pass** (AUDIT 4.1–4.3, 2.6):
  `--accent-rgb` / `--danger-rgb` / `--gold-rgb` tokens, the `#cta-bar`
  border and the `.demo-stage` size in the motor, `.pop-sub` on tokens — one commit,
  a patch bump per game (the dead `Overlay.toast/banner/reward` already went
  with the `Notify` port)
- [ ] CODE — **audit, step 4 — the engine gains its helpers** (AUDIT 3.7–3.9,
  2.7): `Sprite.canvas` pre-scaled by `view.dpr` (games size their caches at
  design px today), `CONFIG.stars` + the Best-score row in `endRound`,
  `mix` / `shade` / `Draw.roundRect` / `TAU` / `lerp` / `ease` beside `clamp`,
  `CONFIG.band` written by the level layer so no game recomputes its biome;
  each game bumps as it is touched
- [ ] CODE — **audit, step 5 — the webshell tidies itself** (AUDIT 4.4, 4.5,
  3.10, 2.1): `wm-in` / `wm-bump` / `wm-float` / `wm-sheen` keyframes and
  `.wm-view` / `.wm-pill` / `.wm-cta` in `view.css`, `el` / `$` / `num` /
  `tween` / `onLang` out of `view.js`, then every screen registered through
  `VW.define` so no module reads another's `window.__X__` at call time
- [ ] CODE — **audit, step 6 — tooling and docs** (AUDIT 2.2, 2.3, 2.5, 2.8,
  3.5, 3.6, 4.7): an ES5 check and a manifest shape check in `update.mjs`,
  engine tests under `vm`, `lab/_catalogue.js` generated beside
  `site/games.js`, one `upper` for the lab and the site, `lab/_lab.css`, and
  the two docs that still describe `build.mjs --fix`
