/*
  tools/video/qr.mjs — a QR code as a matrix of modules, for the end card's
  links (the site, the Discord, a store page).

  Byte mode, error correction M (or H, for a code with a logo in its middle:
  H rebuilds 30 % of the codewords), versions 1 to 10 (up to 213 bytes, far more
  than a link needs), the mask chosen by the standard's penalty rules. Written
  after Project Nayuki's reference QR generator (MIT), cut down to what a URL
  needs — no dependency, like the rest of the tool.

  qr(text, ecl) → { size, modules: [[bool]] }  (modules[y][x], true = dark;
  ecl "M" by default, or "H")
*/

/* per version (index 1..10), per error correction level */
var LEVELS = {
  M: { ecc: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], blocks: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], bits: 0 },
  H: { ecc: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28], blocks: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8], bits: 2 }
};
var ECC_PER_BLOCK, NUM_BLOCKS, ECL_BITS;

function rawDataModules(ver) {
  var r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    var n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}
function dataCodewords(ver) {
  return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK[ver] * NUM_BLOCKS[ver];
}

/* GF(256) over x^8 + x^4 + x^3 + x^2 + 1 */
function mul(x, y) {
  var z = 0;
  for (var i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function divisor(degree) {
  var r = new Array(degree).fill(0), root = 1;
  r[degree - 1] = 1;
  for (var i = 0; i < degree; i++) {
    for (var j = 0; j < degree; j++) {
      r[j] = mul(r[j], root);
      if (j + 1 < degree) r[j] ^= r[j + 1];
    }
    root = mul(root, 0x02);
  }
  return r;
}
function remainder(data, div) {
  var r = new Array(div.length).fill(0);
  data.forEach(function (b) {
    var f = b ^ r.shift();
    r.push(0);
    div.forEach(function (c, i) { r[i] ^= mul(c, f); });
  });
  return r;
}

function alignmentPositions(ver, size) {
  if (ver === 1) return [];
  var n = Math.floor(ver / 7) + 2;
  var step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  var out = [6];
  for (var pos = size - 7; out.length < n; pos -= step) out.splice(1, 0, pos);
  return out;
}

export function qr(text, ecl) {
  var L = LEVELS[ecl || "M"];
  if (!L) throw new Error("qr: unknown error correction level " + ecl);
  ECC_PER_BLOCK = L.ecc; NUM_BLOCKS = L.blocks; ECL_BITS = L.bits;
  var bytes = Array.from(Buffer.from(text, "utf8"));
  var ver = 1;
  for (; ver <= 10; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataCodewords(ver) * 8) break;
  if (ver > 10) throw new Error("qr: too long for a version 10 code: " + text);
  var size = ver * 4 + 17;

  /* the bit stream: mode, count, bytes, terminator, padding */
  var bits = [];
  function put(v, n) { for (var i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); }
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach(function (b) { put(b, 8); });
  var cap = dataCodewords(ver) * 8;
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (var pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  var data = [];
  for (var i = 0; i < bits.length; i += 8) {
    var b = 0;
    for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }

  /* blocks, their error correction, interleaved */
  var nb = NUM_BLOCKS[ver], el = ECC_PER_BLOCK[ver], raw = Math.floor(rawDataModules(ver) / 8);
  var nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(el), blocks = [], k = 0;
  for (i = 0; i < nb; i++) {
    var dat = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1));
    k += dat.length;
    var ecc = remainder(dat, div);
    if (i < nShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  var words = [];
  for (i = 0; i < blocks[0].length; i++)
    for (j = 0; j < blocks.length; j++)
      if (i !== shortLen - el || j >= nShort) words.push(blocks[j][i]);

  /* the function patterns */
  var mod = [], fn = [];
  for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
  function set(x, y, dark) { mod[y][x] = dark; fn[y][x] = true; }
  for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
    for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
      var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
      if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, d !== 2 && d !== 4);
    }
  });
  var al = alignmentPositions(ver, size), last = al.length - 1;
  al.forEach(function (ay, a) {
    al.forEach(function (ax, b) {
      if ((a === 0 && b === 0) || (a === 0 && b === last) || (a === last && b === 0)) return;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
        set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    });
  });
  function format(mask) {
    var d = (ECL_BITS << 3) | mask, r = d;
    for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    var f = ((d << 10) | r) ^ 0x5412;
    function bit(q) { return ((f >>> q) & 1) !== 0; }
    for (q = 0; q <= 5; q++) set(8, q, bit(q));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (q = 9; q < 15; q++) set(14 - q, 8, bit(q));
    for (q = 0; q < 8; q++) set(size - 1 - q, 8, bit(q));
    for (q = 8; q < 15; q++) set(8, size - 15 + q, bit(q));
    set(8, size - 8, true);
  }
  format(0);   // reserves the format area before the data is laid
  if (ver >= 7) {
    var r = ver;
    for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    var vb = (ver << 12) | r;
    for (i = 0; i < 18; i++) {
      var dark = ((vb >>> i) & 1) !== 0, a = size - 11 + i % 3, c = Math.floor(i / 3);
      set(a, c, dark); set(c, a, dark);
    }
  }

  /* the data, in the zigzag */
  var n = 0;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (var v = 0; v < size; v++) for (j = 0; j < 2; j++) {
      var x = right - j, up = ((right + 1) & 2) === 0, yy = up ? size - 1 - v : v;
      if (!fn[yy][x] && n < words.length * 8) {
        mod[yy][x] = ((words[n >>> 3] >>> (7 - (n & 7))) & 1) !== 0;
        n++;
      }
    }
  }

  /* the mask with the lowest penalty */
  var MASKS = [
    function (x, y) { return (x + y) % 2 === 0; },
    function (x, y) { return y % 2 === 0; },
    function (x, y) { return x % 3 === 0; },
    function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
    function (x, y) { return (x * y) % 2 + (x * y) % 3 === 0; },
    function (x, y) { return ((x * y) % 2 + (x * y) % 3) % 2 === 0; },
    function (x, y) { return ((x + y) % 2 + (x * y) % 3) % 2 === 0; }
  ];
  function apply(m) {
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++)
      if (!fn[y][x] && MASKS[m](x, y)) mod[y][x] = !mod[y][x];
  }
  function penalty() {
    var p = 0, x, y, run, dark = 0;
    function lines(get) {
      for (var a = 0; a < size; a++) {
        run = 1;
        for (var b = 1; b <= size; b++) {
          if (b < size && get(a, b) === get(a, b - 1)) run++;
          else { if (run >= 5) p += run - 2; run = 1; }
        }
        var line = "";
        for (b = 0; b < size; b++) line += get(a, b) ? "1" : "0";
        var finder = /(?=(10111010000|00001011101))/g;
        while (finder.exec(line)) { p += 40; finder.lastIndex++; }
      }
    }
    lines(function (a, b) { return mod[a][b]; });
    lines(function (a, b) { return mod[b][a]; });
    for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
      var c = mod[y][x];
      if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3;
    }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (mod[y][x]) dark++;
    var total = size * size;
    p += Math.ceil(Math.abs(dark * 20 - total * 10) / total - 1) * 10;
    return p;
  }
  var best = 0, bestP = Infinity;
  for (var m = 0; m < 8; m++) {
    apply(m); format(m);
    var pm = penalty();
    if (pm < bestP) { bestP = pm; best = m; }
    apply(m);   // XOR again takes it off
  }
  apply(best); format(best);
  return { size: size, modules: mod };
}
