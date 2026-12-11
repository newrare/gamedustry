/*
  tools/video/compose.mjs — render one FORMAT of a game's video from its takes.

  The picture: tools/video/compose.html, loaded in a headless Chrome at the
  video's own size with the cut written into it (window.__SPEC), asked for
  frame after frame and captured; the PNGs are piped straight into ffmpeg.

  The sound (every format but the silent ones): the game's music, from the
  second the storyboard names, under the samples each take logged, laid back
  at the time they fired in the cut, and the house kit's `win` on the end
  card. Mixed by ffmpeg, then muxed with the picture.
*/

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { openPage } from "./cdp.mjs";

var HERE = path.dirname(new URL(import.meta.url).pathname);

export var FORMATS = {
  trailer:  { w: 1920, h: 1080, sound: true },
  vertical: { w: 1080, h: 1920, sound: true },
  square:   { w: 1080, h: 1080, sound: false },
  short:    { w: 1080, h: 1920, sound: true, montage: true },   // TikTok, YouTube Shorts
  long:     { w: 1920, h: 1080, sound: true, montage: true },   // a YouTube gameplay video
  /* CrazyGames' preview: silent, no word, 15-20 s, in 1080p 16:9 AND 2:3,
     its first frame the static cover — and the covers themselves, which ARE
     those first frames (plus a square one), so the two always match */
  "crazy-landscape": { w: 1920, h: 1080, sound: false, montage: true, preview: true, cover: [1920, 1080] },
  "crazy-portrait":  { w: 1080, h: 1620, sound: false, montage: true, preview: true, cover: [800, 1200] },
  "crazy-square":    { w: 1080, h: 1080, sound: false, coverOnly: true, cover: [800, 800] }
};

function url(p) { return "file://" + p; }

/* Frame `f`, drawn and captured. A headless Chrome now and then stops
   answering a screenshot; the frame is drawn and asked for again, and after
   three tries the render fails by name instead of waiting forever. */
async function frame(p, f) {
  for (var tries = 1; ; tries++) {
    try {
      await p.evaluate("window.renderFrame(" + f + ")", 30000);
      var shot = await p.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true }, 30000);
      return Buffer.from(shot.data, "base64");
    } catch (e) {
      if (tries >= 3) throw new Error("frame " + f + ": " + e.message);
      console.error("\n    frame " + f + ": " + e.message + " — trying again");
    }
  }
}

/* The cut on the video's timeline: each scene gets its `start`. */
function timeline(cut) {
  var t = 0;
  return cut.map(function (c, i) {
    var s = Object.assign({}, c, { start: t, last: i === cut.length - 1 });
    t += c.len;
    return s;
  });
}

export async function compose(o) {
  var fmt = FORMATS[o.format], fps = o.fps || 60;
  var scenes, duration, endAt = 0, extra = {};
  if (fmt.coverOnly) {
    scenes = []; duration = 1 / fps; endAt = duration + 1;
  } else if (fmt.preview) {
    /* the cover held, the montage, the cover again: the loop has no seam */
    var pv = o.preview;
    scenes = timeline(o.scenes);
    scenes.forEach(function (s) { s.start += pv.artIn; });
    duration = pv.artIn + scenes.reduce(function (a, s) { return a + s.len; }, 0) + pv.artOut;
    endAt = duration + 1;                       // no end card
    extra = { artIn: pv.artIn, artOut: pv.artOut };
  } else if (fmt.montage) {
    scenes = timeline(o.scenes);
    endAt = scenes.reduce(function (a, s) { return a + s.len; }, 0);
    // a montage says nothing, but ends on the card of links when there are some
    duration = endAt + (o.cta && o.cta.length ? ((o.board.montage || {}).endCard || 3) : 0);
  } else if (o.format === "square") {
    var sq = o.board.square;
    scenes = timeline(sq.cut);
    scenes.forEach(function (s) { s.start += sq.artIn; s.caption = null; });
    var playLen = scenes.reduce(function (a, s) { return a + s.len; }, 0);
    duration = sq.artIn + playLen + sq.artOut;
    endAt = duration + 1;                       // no end card
    extra = { artIn: sq.artIn, artOut: sq.artOut, crop: sq.crop, cropTop: sq.cropTop };
  } else {
    scenes = timeline(o.board.cut);
    endAt = scenes.reduce(function (a, s) { return a + s.len; }, 0);
    duration = endAt + o.board.endCard;
  }

  var takes = {};
  Object.keys(o.takes).forEach(function (id) {
    var m = o.takes[id];
    takes[id] = { dir: url(m.dir), fps: m.fps, frames: m.frames, design: m.design, focus: m.focus,
                  level: m.level, band: m.band || null };
  });

  var spec = Object.assign({
    format: o.format, w: fmt.w, h: fmt.h, fps: fps, duration: duration, endAt: endAt,
    scenes: scenes, takes: takes, captions: o.words.captions, words: o.words.chrome,
    tagline: o.words.tagline, cta: o.cta || [], site: o.site || null, theme: o.theme,
    /* the box round the pilot's focus that no word or picture may cover, in
       design px: `side` either way, `above` and `below` it */
    subject: Object.assign({ side: 120, above: 120, below: 300 }, o.board.subject || {}), hud: (o.board.montage && o.board.montage.hud) || 0, font: url(o.font), fontWeight: o.fontWeight,
    art: Object.fromEntries(Object.entries(o.art).map(function (e) { return [e[0], url(e[1])]; }))
  }, extra);

  fs.mkdirSync(o.work, { recursive: true });
  var html = fs.readFileSync(path.join(HERE, "compose.html"), "utf8")
    .replace("<script>\n(function", "<script>window.__SPEC = " + JSON.stringify(spec) + ";</script>\n<script>\n(function");
  var page = path.join(o.work, "compose-" + o.format + "-" + o.lang + ".html");
  fs.writeFileSync(page, html);

  var total = Math.round(duration * fps), ff = null, ffDone = null;
  var p = await openPage({ w: fmt.w, h: fmt.h, dpr: 1, label: "video-compose", log: true });
  try {
    await p.send("Page.navigate", { url: url(page) });
    for (var i = 0; i < 100; i++) {
      if (await p.evaluate("typeof window.renderFrame === 'function'")) break;
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    /* the art never stands on a word, and no word leaves its box: checked on every third frame before a
       single frame is encoded, so a layout that fails costs seconds */
    var met = [];
    for (var q = 0; q < total; q += 3) {
      var m = await p.evaluate("window.renderFrame(" + q + ")");
      if (m && m.length) met.push((q / fps).toFixed(2) + " s: " + Array.from(new Set(m)).join(", "));
    }
    if (met.length) throw new Error(o.format + " " + o.lang + ": the layout fails at " + met.length +
      " checked frames (art on a word, or a word out of its box) — fix it in compose.html (FORMATS." + o.format + ")\n      " + met.slice(0, 8).join("\n      "));
    if (o.check) return { out: null, duration: duration };

    /* the cover: frame 0, held still by the format, scaled to the size the
       portal asks for */
    if (fmt.cover) {
      fs.mkdirSync(path.dirname(o.cover), { recursive: true });
      var raw = path.join(o.work, o.format + "-cover.png");
      fs.writeFileSync(raw, await frame(p, 0));
      var sc = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw,
        "-vf", "scale=" + fmt.cover[0] + ":" + fmt.cover[1] + ":flags=lanczos", o.cover], { stdio: "inherit" });
      if (sc.status !== 0) throw new Error("ffmpeg (cover) failed");
      fs.rmSync(raw);
    }
    if (fmt.coverOnly || o.coversOnly) return { out: null, cover: o.cover, duration: duration };

  var silent = path.join(o.work, o.format + "-" + o.lang + "-picture.mp4");
  ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    "-c:v", "libx264", "-preset", "medium"].concat(fmt.h > fmt.w
      /* a vertical video is often uploaded from a phone, where TikTok caps the
         file (72 MB on Android, per third-party guides): a capped bitrate
         keeps 30 s near 40 MB */
      ? ["-crf", "19", "-maxrate", "12M", "-bufsize", "24M"]
      : ["-crf", "17"], ["-pix_fmt", "yuv420p", "-r", String(fps), silent]),
    { stdio: ["pipe", "inherit", "inherit"] });
  ffDone = new Promise(function (res, rej) { ff.on("close", function (c) { c === 0 ? res() : rej(new Error("ffmpeg (picture) failed")); }); });

    for (var f = 0; f < total; f++) {
      var buf = await frame(p, f);
      if (!ff.stdin.write(buf)) await new Promise(function (r) { ff.stdin.once("drain", r); });
      if (f % fps === 0) process.stdout.write("\r    " + o.format + " " + o.lang + "  " + Math.round(f / fps) + " / " + Math.round(duration) + " s   ");
    }
    process.stdout.write("\n");
  } finally {
    if (ff) ff.stdin.end();
    await p.close();
  }
  await ffDone;

  fs.mkdirSync(path.dirname(o.out), { recursive: true });
  if (!fmt.sound) {
    fs.renameSync(silent, o.out);
    return { out: o.out, duration: duration };
  }

  var wav = path.join(o.work, o.format + "-" + o.lang + "-sound.wav");
  mix({ scenes: scenes, takes: o.takes, duration: duration, endAt: endAt, music: o.music, sting: o.sting, out: wav });
  var r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", wav,
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", o.out], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg (mux) failed");
  fs.rmSync(silent); fs.rmSync(wav);
  return { out: o.out, duration: duration };
}

/* The music bed and every logged sample, on the cut's timeline. */
function mix(o) {
  var D = o.duration, inputs = ["-ss", String(o.music.from), "-t", String(D + 0.5), "-i", o.music.file];
  var files = [], events = [];
  o.scenes.forEach(function (sc) {
    var tk = o.takes[sc.take], sp = sc.speed || 1;
    (tk.sfx || []).forEach(function (e) {
      var at = sc.start + (e.t - sc.in) / sp;
      if (e.t < sc.in || at >= sc.start + sc.len - 0.05) return;
      events.push({ at: at, file: path.join(tk.dir, "sfx", e.file), vol: e.vol, rate: e.rate * (sp === 1 ? 1 : 1) });
    });
  });
  if (o.sting) events.push({ at: o.endAt + 0.1, file: o.sting, vol: 0.9, rate: 1 });
  events.forEach(function (e) { if (files.indexOf(e.file) < 0) files.push(e.file); });
  files.forEach(function (f) { inputs.push("-i", f); });

  var fc = [], mixIn = ["[m]"];
  var mv = o.music.gain == null ? 0.6 : o.music.gain;
  fc.push("[0:a]aresample=48000,atrim=0:" + D.toFixed(3) + ",afade=t=in:d=0.25,afade=t=out:st=" + (D - 2).toFixed(3) + ":d=2,volume=" + mv + "[m]");
  files.forEach(function (f, i) {
    var mine = events.filter(function (e) { return e.file === f; });
    var labels = mine.map(function (e, j) { return "[f" + i + "_" + j + "]"; });
    fc.push("[" + (i + 1) + ":a]aresample=48000,aformat=channel_layouts=stereo,asplit=" + mine.length + labels.join(""));
    mine.forEach(function (e, j) {
      var lab = "[e" + i + "_" + j + "]";
      var rate = Math.max(0.5, Math.min(2, e.rate || 1));
      fc.push(labels[j] + (rate !== 1 ? "asetrate=" + Math.round(48000 * rate) + ",aresample=48000," : "") +
        "volume=" + ((e.vol == null ? 1 : e.vol) * (o.music.sfx == null ? 0.7 : o.music.sfx)).toFixed(3) +
        ",adelay=" + Math.round(e.at * 1000) + ":all=1" + lab);
      mixIn.push(lab);
    });
  });
  fc.push(mixIn.join("") + "amix=inputs=" + mixIn.length + ":normalize=0:duration=first,alimiter=limit=0.95[out]");
  var script = o.out + ".filter";
  fs.writeFileSync(script, fc.join(";\n"));
  var r = spawnSync("ffmpeg", ["-y", "-loglevel", "error"].concat(inputs,
    ["-/filter_complex", script, "-map", "[out]", "-ac", "2", "-ar", "48000", o.out]), { stdio: "inherit" });
  fs.rmSync(script);
  if (r.status !== 0) throw new Error("ffmpeg (sound) failed");
}
