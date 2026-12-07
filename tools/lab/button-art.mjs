#!/usr/bin/env node
/*
  Publish the painted pictograms of a button into the web shell's own art.

    lab/mobile-button/icon-white-<name>.webp     the lab's cut of the sheet
       │  node tools/lab/button-art.mjs           (lab/mobile-button/cut-icons.mjs)
       ▼
    assets/image/shell/btn-<role>.webp           what every web build embeds,
                                                 as CONFIG.shellArt.btn<Role>

  The set is `white` — one cream enamel made to sit on any button colour —
  chosen in lab/mobile-button.html (icons: white). A cut is RENAMED on the way:
  the lab names a pictogram by what it shows (house, bag, x), the shell by the
  name packages/webshell/menu.js already calls its stroke by (home, store,
  close), and that name is how a button finds its painted twin (menu.js,
  `bicon`). Only the pictograms the shell draws on a button are published:
  every file under assets/image/shell/ is embedded in every web build, and the
  lab's `pause` and `mute` have no button in it.

  The published files are committed, like the rest of assets/image/shell/: the
  build never cuts or encodes them. Run this again when the sheet is repainted
  and re-cut.
*/
import { copyFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FROM = path.join(ROOT, 'lab', 'mobile-button');
const TO = path.join(ROOT, 'assets', 'image', 'shell');
const STYLE = 'white';

/* the lab's name -> the shell's pictogram name (menu.js, ICON) */
const ROLES = {
  play: 'play', replay: 'reset', arrow: 'next', house: 'home', map: 'map', menu: 'menu',
  settings: 'gear', help: 'help', book: 'book', sound: 'music', bag: 'store', x: 'close',
  check: 'check', lock: 'lock',
};

let total = 0;
for (const [name, role] of Object.entries(ROLES)) {
  const src = path.join(FROM, `icon-${STYLE}-${name}.webp`);
  if (!existsSync(src)) {
    console.error(`missing: ${path.relative(ROOT, src)} (run lab/mobile-button/cut-icons.mjs ${STYLE})`);
    process.exitCode = 1;
    continue;
  }
  const dst = path.join(TO, `btn-${role}.webp`);
  copyFileSync(src, dst);
  total += statSync(dst).size;
  console.log(`${name.padEnd(9)} -> ${path.relative(ROOT, dst)}`);
}
console.log(`${Object.keys(ROLES).length} pictograms, ${(total / 1024).toFixed(1)} KB`);
