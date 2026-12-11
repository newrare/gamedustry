# The commands that used to be CI.
#
# GitHub Actions never ran on this repo — every job was refused before a runner
# was allocated — so the two workflows were deleted and what they did lives
# here, run by hand. Vercel is untouched: it deploys the site from its own git
# integration on every push to main, and needs nothing from this file.
#
#   make check   the three build gates, before a commit
#   make test [GAME=<slug>]     the web shell's view system, in a real build
#   make push [GAME=<slug>]   check, push, then publish to itch (every game, or one)
#   make itch [GAME=<slug>]   re-publish to itch without pushing
#   make site    assemble dist/site locally
#   make serve   the dev loop, with reload on save
#   make preview the same site built once, no reload — restart it to rebuild
#   make lab     every lab page behind one back office, at http://localhost:8095/
#   make studio  the same back office, no watcher, no reload — restart it to rebuild
#   make store   the store card composer, at http://localhost:8091/
#   make events  the callouts / cues bench, at http://localhost:8092/ (and /kit, the house sound kit; /library, the sfx by ear; /pop, the Pop styles)
#   make sfx     re-index assets/audio/sfx/ into index.json after adding or renaming a file
#   make kit     re-cut the house sound kit (assets/audio/kit/) after editing kit.json by hand
#   make models  re-index assets/model/ into index.json after adding or changing a 3D pack
#   make text    the copy desk, at http://localhost:8093/
#   make village the village composer, at http://localhost:8094/
#   make stickers the sticker review desk, at http://localhost:8096/
#   make listings the Google Play listing desk, every game's form, at http://localhost:8097/
#   make play GAME=<slug> | ALL=1 [DRY=1] [BUNDLE=1]  push the Play listing (text, pictures, bundle) through the API
#   make meta    the itch page copy, one file per game
#   make shots [GAME=<slug>]   every level of two biomes, the map, the village and
#                              each door x tab → assets/image/screen/ (old ones deleted)
#   make map   [GAME=<slug>]   just the level map
#   make guides [GAME=<slug>]  re-read the site's guide pages out of the games, words AND pictures
#   make video GAME=<slug> [FORMAT=short|long|trailer|vertical|square] [COUNT=n|SEED=n] [IN=en|fr]  the game's videos (docs/VIDEO.md)
#   make android GAME=<slug>   the signed .aab for the Play Console
#   make ng      zip the 13 for a Newgrounds submission
#   make gamepix GAME=<slug>   the zip to upload on GamePix (their SDK wired in)
#   make poki GAME=<slug>      the zip to upload on Poki (their SDK wired in)
#   make crazygames GAME=<slug> the zip to upload on CrazyGames (their SDK v3 wired in)
#
# Written for GNU Make 3.81, which is what macOS ships: no .ONESHELL, so every
# recipe line is its own shell.

MD := docs/ README.md CLAUDE.md TODO.md

.PHONY: help check test push itch site serve preview lab studio store events sfx kit models text village stickers listings play meta shots map guides video ng android gamepix poki crazygames

# Matched, not a line range: adding a target used to mean editing a `sed` range
# here too, and forgetting silently truncated this list.
help:
	@grep -E '^#   make ' Makefile | sed 's/^# \{0,1\}//'

# The two things in this repo that are checked by running them rather than by
# comparing bytes: the view stack, the modal layer, the wallet band and what
# ESCAPE does (views.mjs, which builds the game it drives), then the full-screen
# effects and every game playing under them without an exception (screenfx.mjs,
# which reads the committed playables: `make check` first).
test:
	node tools/test/views.mjs $(GAME)
	node tools/test/screenfx.mjs $(GAME)

# `update.mjs` builds every artifact and both catalogues, then runs the three
# checks Actions used to run: the artifacts match their sources, the catalogues
# are current, every creative is under 5 MB. mdformat first, because a table it
# realigns after the check would leave the tree dirty.
check:
	mdformat $(MD)
	node tools/update.mjs

# The one guard worth having: deploy-itch stamps the build `<day>-<short sha>`
# and appends `-dirty` when the tree is not clean, which traces back to nothing.
# So push the commit first, then publish from it — in that order, so the sha in
# the version is one the remote actually has.
push: check
	@test -z "$$(git status --porcelain)" || { \
	  echo ""; \
	  echo "the tree is dirty — commit first, or itch gets a -dirty build:"; \
	  git status --short; \
	  exit 1; \
	}
	git push
	node tools/publish/deploy-itch.mjs $(if $(GAME),--game=$(GAME),--all)
	@echo ""
	@echo "Vercel redeploys the site from the push on its own."
	@echo "On itch, tick 'played in the browser' on any upload that is new."

# butler uploads a build and cannot touch the page around it: the title, copy,
# tags, cover, screenshots and that checkbox have no public API.
itch:
	node tools/publish/deploy-itch.mjs $(if $(GAME),--game=$(GAME),--all)

site:
	node tools/build/build-site.mjs

serve:
	node tools/lab/serve-site.mjs

# Same server, frozen: one build at start, no watcher, no reload. For testing
# by hand while an agent is editing the sources.
preview:
	node tools/lab/serve-site.mjs --no-watch

# Every page of lab/ on one port, localhost only: a back office that lists them
# and opens each beside the list. The four tools below are started the first
# time they are opened, each in its own process under its own prefix
# (/events/, /text/, /store/, /village/); their own targets still work alone.
lab:
	node tools/lab/serve-lab.mjs

# Same back office, frozen: no tool watches the sources, so nothing reloads
# under the hand while an agent is editing them. An apply still rebuilds.
studio:
	node tools/lab/serve-lab.mjs --no-watch

# lab/store-card.html needs a server for two things it cannot do over file://:
# list what a game owns, and write the image it composed into assets/image/<store>/.
store:
	node tools/lab/serve-store.mjs

# Every callout, notification and cue a game fires, listed off its own source
# and played inside its own build, on two pages: / is the messages (callouts and
# notices), /sound the cues, one card per clip. Same reason for a server as the
# composer — it reads the sources back and serves a built game on a scriptable
# origin — plus one more: Apply writes the change back into
# games/<slug>/game.js (tools/lab/apply-events.mjs) and re-cuts a swapped clip.
# A line signed off is checked into lab/events-review.json; a game whose every
# line is checked is green in the picker.
# Both put the game's own MOMENT under each event: REC records the game being
# played (lab/events-clips/, ignored by git) and ↻ loops it under a row; EN, on
# the message page, keeps a callout in English on the French screen.
# `node tools/lab/scan-events.mjs <slug>` is the same list as text, no browser.
events:
	node tools/lab/serve-events.mjs

# The sfx folder read back into assets/audio/sfx/index.json — durations,
# channels, packs, licences — which the bench's file menu and the library page
# (`make events` → /library) read instead of listing 870 names. It is an input,
# committed like assets/image/embed/: tools/update.mjs never runs ffprobe, so
# this is run by hand when a file is added, removed or renamed.
sfx:
	node tools/lab/index-sfx.mjs

# The house sound kit — what the shell sounds like in every game — re-cut and
# levelled out of assets/audio/kit/kit.json. The kit page (`make events` → /kit)
# runs the same cut on Save; this is for a kit.json edited by hand. The cuts are
# committed, so tools/update.mjs never runs ffmpeg.
kit:
	node tools/lab/cut-kit.mjs

# The 3D model packs read back into assets/model/index.json — triangles, size,
# category, licence — which lab/models.html lists (a page cannot list a folder).
# Committed like the sfx index; run when a pack is added or changed.
models:
	node tools/lab/index-models.mjs

# Every word a game shows a player, EN and FR side by side, read off the four
# sources instead of one call at a time. Same reason for a server as the two
# above, plus the one that matters: APPLY writes the correction back into
# manifest.json, game.js and page.html (tools/lab/apply-text.mjs), then rebuilds
# the game and the catalogues so the tree still passes `make check`.
# `node tools/lab/scan-text.mjs <slug>` is the same list as text, no browser.
text:
	node tools/lab/serve-text.mjs

# A game's title screen laid out as a PLACE: a painted hub, and the game's own
# houses standing on it, each one the door to a screen the web shell already
# has. Same two reasons for a server as the three above — it lists what a game
# owns, and APPLY writes: a draft into lab/village-presets.json, or `web.village`
# into games/<slug>/manifest.json, with the patch bump and the rebuild that
# touching a game's sources owes (CLAUDE.md).
village:
	node tools/lab/serve-village.mjs

# Every adopted sticker of every game on one page, each cut shown back on the
# sheet it came from, to be checked by eye and marked OK or REDO with a note.
# The marks land in lab/sticker-review.json, which is the re-cut's work order:
# `cut-objects.mjs --only` rewrites the stickers it names and nothing else.
stickers:
	node tools/lab/serve-stickers.mjs

# One page a game in the order the Play Console asks, regenerated from the
# manifests on every visit (tools/publish/store-meta.mjs --play --html).
listings:
	node tools/lab/serve-play.mjs

# The listing the desk shows, sent through the Play Developer API: one edit per
# game, validated by Play, committed unless DRY=1. BUNDLE=1 adds the .aab on the
# internal track. Credentials: ~/.newrare/play-service-account.json.
play:
	@test -n "$(GAME)$(ALL)" || { echo "usage: make play GAME=<slug> | ALL=1  [DRY=1] [BUNDLE=1]"; exit 1; }
	node tools/publish/play-push.mjs $(if $(GAME),--game=$(GAME),--all) $(if $(DRY),--dry-run) $(if $(BUNDLE),--bundle)

meta:
	node tools/publish/store-meta.mjs --all --out=dist/meta

# A scripted pilot replays every game's web build in headless Chrome and writes
# one picture per level of the first two biomes (the middle of each round,
# -01 to -12), the level map, the village with its words off, then, for a game
# with an army (stratideck), five officers face then back, and last every door
# of the village once per tab of its sheet. A full run deletes the game's old
# pictures first. Several minutes a game, so GAME=<slug> is how one is redone;
# `make map` is the map alone and renumbers nothing (so do --village-only,
# --doors-only and --cards-only on the tool itself).
#
# The images are an input, like the painted art: nothing rebuilds them, and the
# site picks them up on its next build — `make check && make site` after a run.
shots:
	node tools/lab/shoot-screens.mjs $(GAME)

map:
	node tools/lab/shoot-screens.mjs $(GAME) --map-only

# The site's guide pages (/guide/<slug>, both languages) are the games' own
# guides, read out of their web build into assets/guide/<slug>/. `make check`
# already refreshes the WORDS of any game that changed; this retakes the
# pictures too — a dozen seconds a game — for a page that was added or one
# that draws something new.
guides:
	node tools/build/gen-guides.mjs --shoot $(GAME)

# A game's videos, from its storyboard (video/<slug>/) to dist/video/<slug>/:
# the trailer for Play, itch and YouTube, the vertical cut for Shorts, the
# square hover preview for Poki (docs/VIDEO.md). The takes are kept between
# runs; RESHOOT=<id>|all shoots one again.
video:
	node tools/video/video.mjs $(GAME) $(if $(FORMAT),--format $(FORMAT)) $(if $(IN),--lang $(IN)) $(if $(RESHOOT),--reshoot $(RESHOOT)) $(if $(COUNT),--count $(COUNT)) $(if $(SEED),--seed $(SEED))

# One game to one .aab. The web build, the Capacitor project and Gradle, in
# that order — gen-native re-runs the build itself, so this target is the same
# command whether native/<slug>/ exists or not. It signs only if
# native/<slug>/android/keystore.properties is there; Gradle says so otherwise
# rather than producing a bundle Play will refuse.
#
# There is no `make play`: the first .aab goes up through the console by hand
# (supply cannot create an app), and every later one is
# `cd native/<slug> && fastlane android beta`.
android:
	@test -n "$(GAME)" || { echo "usage: make android GAME=<slug>"; exit 1; }
	node tools/publish/gen-native.mjs $(GAME)
	cd native/$(GAME)/android && ./gradlew --quiet bundleRelease
	@ls -l native/$(GAME)/android/app/build/outputs/bundle/release/*.aab

# Newgrounds takes a zip with index.html at its TOP level, so each one is zipped
# from inside its own folder. The itch destination is already the right build —
# one self-contained document, no network — so there is nothing portal-specific
# to produce. Their SDK (medals, scoreboards) is optional and not wired.
ng:
	node tools/build/build.mjs --target=web --dest=itch
	mkdir -p dist/newgrounds
	for d in dist/itch/*/; do \
	  slug=$$(basename $$d); \
	  ( cd $$d && zip -q -X -FS ../../newgrounds/$$slug.zip index.html ); \
	done
	@ls -l dist/newgrounds/*.zip | awk '{printf "  %5.0f KB  %s\n", $$5/1024, $$9}'

# GamePix takes one game at a time, as a zip with index.html at its TOP level,
# so it is zipped from inside its own folder like Newgrounds'. Unlike that one
# the build is the portal's own: packages/platform/gamepix.js is section 4, and
# their SDK is loaded from their host by a <script> in the <head> — the one
# external request any build of this repo makes. Test it over http before the
# upload, where the SDK simulates the Player:
#   cd dist/gamepix/<slug> && python3 -m http.server 8098
#   http://localhost:8098/index.html?gpx_inspector=1
gamepix:
	@test -n "$(GAME)" || { echo "usage: make gamepix GAME=<slug>"; exit 1; }
	node tools/build/build.mjs --target=web --dest=gamepix --game=$(GAME)
	cd dist/gamepix/$(GAME) && zip -q -X -FS ../$(GAME).zip index.html
	@ls -l dist/gamepix/$(GAME).zip | awk '{printf "  %5.0f KB  %s\n", $$5/1024, $$9}'

# Poki takes a folder or a zip with index.html at its top level, tested in the
# Poki Inspector (https://inspector.poki.dev/, "open folder"). Same build as
# GamePix's with packages/platform/poki.js as section 4 and Poki's SDK in the
# <head>. Locally:
#   cd dist/poki/<slug> && python3 -m http.server 8099
poki:
	@test -n "$(GAME)" || { echo "usage: make poki GAME=<slug>"; exit 1; }
	node tools/build/build.mjs --target=web --dest=poki --game=$(GAME)
	cd dist/poki/$(GAME) && zip -q -X -FS ../$(GAME).zip index.html
	@ls -l dist/poki/$(GAME).zip | awk '{printf "  %5.0f KB  %s\n", $$5/1024, $$9}'

# CrazyGames takes a zip with index.html at its top level, uploaded in the
# developer portal (https://developer.crazygames.com/). Same build as Poki's
# with packages/platform/crazygames.js as section 4 and the SDK v3 in the
# <head>. Locally the SDK runs in its `local` environment (simulated ads):
#   cd dist/crazygames/<slug> && python3 -m http.server 8097
crazygames:
	@test -n "$(GAME)" || { echo "usage: make crazygames GAME=<slug>"; exit 1; }
	node tools/build/build.mjs --target=web --dest=crazygames --game=$(GAME)
	cd dist/crazygames/$(GAME) && zip -q -X -FS ../$(GAME).zip index.html
	@ls -l dist/crazygames/$(GAME).zip | awk '{printf "  %5.0f KB  %s\n", $$5/1024, $$9}'
