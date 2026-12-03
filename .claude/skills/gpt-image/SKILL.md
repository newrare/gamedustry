---
name: gpt-image
description: SUSPENDED since 2026-12-02 — the user's ChatGPT Plus licence has expired, so never run `codex` and never generate an image with GPT until the user says the licence is back. When asked to generate, draw, render or redo an image, a sprite, a sheet or any picture "with GPT", "with Codex" or "with ChatGPT", or to pilot an image generation task, write the complete prompts and hand them over as text instead. When active again, this skill generates images with GPT through the local Codex CLI (logged in with the user's ChatGPT Plus account, no API key, no MCP) while Claude writes the prompts, reviews every result by eye and iterates.
---

# Pilot GPT image generation through Codex

> **Suspended since 2026-12-02.** The user's ChatGPT Plus licence has expired,
> and it is the only thing that pays for these images (no API key). Until the
> user says it has been reactivated:
>
> - do not run `codex exec`, `codex login` or any other `codex` command, not
>   even to check whether it still works — a call without a licence fails or
>   hangs, and a batch of them in the background fails silently;
> - do not look for another way to reach GPT (an API key, another CLI, a
>   browser session);
> - when an image is needed, do step 1 only: write each prompt, complete and
>   self-contained, to `<name>.prompt.txt` and show it to the user as one
>   block to paste wherever they generate it. Steps 3 and 4 still apply to a
>   PNG the user brings back.
>
> Tools that only PRINT a brief (`node tools/lab/islets.mjs prompt <id>`) are
> unaffected: they call nothing.
>
> To reactivate: the user says so. Then check `codex login status`, delete
> this block and restore the description's first sentence. Everything below
> is the procedure as it stood, kept for that day.

Claude is the art director, GPT is the painter. Claude writes the prompt,
hands it to `codex exec`, looks at the PNG that comes back, and decides:
keep it, fix the prompt and redo it, or ask Codex to retouch it. GPT never
decides anything on its own.

`codex` is `~/.local/bin/codex`, a wrapper around the binary bundled in the
VS Code ChatGPT extension. It is logged in with the user's ChatGPT account
(`codex login status` says "Logged in using ChatGPT"), so every image is paid
by the ChatGPT Plus quota, never by an API key.

## When — and where the files go

- Only when the user asks. The repo's CLAUDE.md forbids creating a game's app
  icon or painted artwork on Claude's own initiative: this skill does not
  change that rule, it is a tool the user calls.
- Output goes to the folder the user names. Without one, use
  `.codex/generated-review/<task>/` (never committed). Never write into
  `assets/image/master/`, `assets/image/icon/` or anything under `games/`
  unless the user names that destination.

## 1. Write the prompt

Apply the user's global image-prompt rules (`~/.claude/CLAUDE.md`, *Image
generation prompts*) to every prompt, without exception:

- one complete, self-contained prompt per image — no shared block;
- the five-fingers line first among the closing lines when a hand or a
  character is shown;
- the "nothing around the subject" line;
- the content-policy line;
- an item drawn bare, never in a badge;
- the transparency line last when the asset needs alpha.

Write the prompt to a file next to the output (`<name>.prompt.txt`), so a
redo starts from the exact text that was sent.

## 2. Hand it to Codex

One image per call. Run from the output folder so Codex can write there:

```bash
OUT=.codex/generated-review/<task>; mkdir -p "$OUT"
touch "$OUT/.start-<name>"
codex exec --skip-git-repo-check --ephemeral -s workspace-write -C "$OUT" \
  -o "$OUT/<name>.reply.txt" \
  "Use your image generation tool to generate exactly one image from the prompt below. Do not rewrite or shorten the prompt. Save the result as <name>.png in the current directory. Do nothing else: no other file, no code, no commentary beyond the saved file name.

PROMPT:
$(cat "$OUT/<name>.prompt.txt")" < /dev/null > "$OUT/<name>.log" 2>&1
```

- `< /dev/null` is mandatory: without a terminal, `codex exec` waits for
  stdin to close ("Reading additional input from stdin...") and never starts.

- A call takes tens of seconds to a few minutes: run it with
  `run_in_background: true` and wait for the notification, never poll.
- Several images: one background call each, in the same turn. They draw on
  the same ChatGPT quota, so keep a batch to a handful: five or six at once
  come back in two to three minutes (31 islets in six batches on 2026-11-22).
  A call still silent after five minutes while its batch has finished is
  stuck: kill it and run it again alone.
- A zone the prompt describes by its geometry ("the rectangle from 18% to
  82%…") gets PAINTED as a panel unless the prompt says it is an instruction
  and not a shape to draw: no outline, no change of colour or level.
- Judge transparency on a flat colour, never in a viewer: composite the PNG
  over a plain ground (ffmpeg `overlay`) before looking at it. The RGB left
  under fully transparent pixels reads as a haze otherwise.
- If `<name>.png` is missing after the run, Codex generated it but did not
  copy it: take the newest file of `~/.codex/generated_images/` that is newer
  than the marker (`find ~/.codex/generated_images -name '*.png' -newer "$OUT/.start-<name>"`)
  and copy it to `<name>.png`. With several runs in flight that match is
  ambiguous — rerun that one alone instead of guessing.
- A refusal or an error is in `<name>.reply.txt`: read it, say it, and adjust
  the prompt (usually the wording of a fight or a monster) rather than retry
  verbatim.

## 3. Review every image by eye

Open the PNG with the Read tool and check it against the prompt, not against
a vague impression:

- the subject, its pose, its colours, the camera asked for;
- hands: count the fingers;
- nothing added around the subject (sparkles, glow, stars, motion lines);
- an item without a badge, disc or frame;
- transparency, when asked: check the alpha channel, not the look —
  `sips -g hasAlpha <name>.png`. A checkerboard painted into the picture is a
  fake transparency and a failure.

Say what is wrong in one line per defect. Then either:

- **redo** — fix the prompt (be more explicit about what went wrong), save
  it, and run step 2 again under a new name (`<name>-v2`);
- **retouch** — when the picture is right except for one detail, attach it:
  `codex exec ... -i "$OUT/<name>.png" "Edit the attached image: <one precise change>. Keep everything else identical. Save as <name>-v2.png ..."`.

Stop after three attempts on one image and show the user the best one with
what still fails: the user decides whether to keep going.

## 4. Hand back

List the files kept, with their full paths, and for each one what was asked
and what is still off. Show the final images to the user by path; do not
publish them anywhere.
