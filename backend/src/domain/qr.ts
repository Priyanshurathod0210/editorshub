/**
 * A small QR code encoder: byte mode, error correction level M, versions 1 to
 * 10 (up to 213 bytes, plenty for a UPI payment link). No dependencies, no
 * I/O, so the web app, scripts and tests share it.
 *
 * It follows ISO/IEC 18004: data bits, Reed-Solomon error correction over
 * GF(256), block interleaving, function patterns (finders, timing, alignment,
 * format and version information), the zig-zag codeword placement and all
 * eight masks scored with the standard penalty rules.
 */

export type QrCode = {
  version: number;
  mask: number;
  /** Modules per side (21 for version 1, +4 per version). */
  size: number;
  /** modules[y][x]: true is dark. */
  modules: boolean[][];
};

/** Most bytes that fit at level M in version 10. */
export const QR_MAX_BYTES = 213;

const MAX_VERSION = 10;
// Level M, indexed by version (index 0 unused).
const ECC_PER_BLOCK = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGNMENT: number[][] = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
// Format bits for level M are 00.
const ECL_M_BITS = 0;

/** Modules available for data and error correction in a version. */
function rawDataModules(ver: number) {
  let n = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const align = Math.floor(ver / 7) + 2;
    n -= (25 * align - 10) * align - 55;
    if (ver >= 7) n -= 36;
  }
  return n;
}

function dataCodewords(ver: number) {
  return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK[ver] * BLOCKS[ver];
}

/** Byte capacity of a version at level M. */
export function qrCapacity(ver: number) {
  const countBits = ver < 10 ? 8 : 16;
  return Math.floor((dataCodewords(ver) * 8 - 4 - countBits) / 8);
}

// ---- Reed-Solomon over GF(2^8), polynomial x^8 + x^4 + x^3 + x^2 + 1 -------

function gfMul(x: number, y: number) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree: number) {
  const out = new Array<number>(degree).fill(0);
  out[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      out[j] = gfMul(out[j], root);
      if (j + 1 < degree) out[j] ^= out[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return out;
}

function rsRemainder(data: number[], divisor: number[]) {
  const out = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ (out.shift() as number);
    out.push(0);
    for (let i = 0; i < divisor.length; i++) out[i] ^= gfMul(divisor[i], factor);
  }
  return out;
}

// ---- data -------------------------------------------------------------------

function pickVersion(len: number) {
  for (let v = 1; v <= MAX_VERSION; v++) if (len <= qrCapacity(v)) return v;
  throw new Error(`Too long for a QR code here: ${len} bytes (most is ${QR_MAX_BYTES}).`);
}

function dataBits(bytes: Uint8Array, ver: number) {
  const bits: number[] = [];
  const push = (val: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4); // byte mode
  push(bytes.length, ver < 10 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const cap = dataCodewords(ver) * 8;
  push(0, Math.min(4, cap - bits.length)); // terminator
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) push(pad, 8);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  return words;
}

/** Splits data into blocks, adds error correction to each, interleaves. */
function withEcc(data: number[], ver: number) {
  const numBlocks = BLOCKS[ver];
  const eccLen = ECC_PER_BLOCK[ver];
  const raw = Math.floor(rawDataModules(ver) / 8);
  const shortBlocks = numBlocks - (raw % numBlocks);
  const shortLen = Math.floor(raw / numBlocks);
  const divisor = rsDivisor(eccLen);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < shortBlocks ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, divisor);
    if (i < shortBlocks) dat.push(0); // placeholder, skipped when interleaving
    blocks.push(dat.concat(ecc));
  }
  const out: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((b, j) => {
      if (i !== shortLen - eccLen || j >= shortBlocks) out.push(b[i]);
    });
  }
  return out;
}

// ---- the grid ----------------------------------------------------------------

class Grid {
  readonly size: number;
  readonly modules: boolean[][];
  readonly fixed: boolean[][];

  constructor(readonly version: number) {
    this.size = version * 4 + 17;
    this.modules = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
    this.fixed = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
    this.drawFunctionPatterns();
  }

  private set(x: number, y: number, dark: boolean) {
    this.modules[y][x] = dark;
    this.fixed[y][x] = true;
  }

  private drawFunctionPatterns() {
    const n = this.size;
    for (let i = 0; i < n; i++) {
      this.set(6, i, i % 2 === 0);
      this.set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          this.set(x, y, d !== 2 && d !== 4);
        }
      }
    }
    const pos = ALIGNMENT[this.version];
    const last = pos.length - 1;
    for (let i = 0; i <= last; i++) {
      for (let j = 0; j <= last; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) this.set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
    this.drawFormat(0); // reserves the area; redrawn once the mask is chosen
    this.drawVersion();
  }

  drawFormat(mask: number) {
    const n = this.size;
    const data = (ECL_M_BITS << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) this.set(8, i, bit(i));
    this.set(8, 7, bit(6));
    this.set(8, 8, bit(7));
    this.set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) this.set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) this.set(8, n - 15 + i, bit(i));
    this.set(8, n - 8, true); // the dark module
  }

  private drawVersion() {
    if (this.version < 7) return;
    let rem = this.version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (this.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = this.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      this.set(a, b, dark);
      this.set(b, a, dark);
    }
  }

  placeCodewords(words: number[]) {
    const n = this.size;
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // skip the vertical timing column
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < n; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const y = upward ? n - 1 - vert : vert;
          if (this.fixed[y][x] || i >= words.length * 8) continue;
          this.modules[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
    }
  }

  applyMask(mask: number) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (this.fixed[y][x]) continue;
        if (maskBit(mask, x, y)) this.modules[y][x] = !this.modules[y][x];
      }
    }
  }
}

function maskBit(mask: number, x: number, y: number) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

const FINDER_A = [true, false, true, true, true, false, true, false, false, false, false];
const FINDER_B = [false, false, false, false, true, false, true, true, true, false, true];

/** The standard penalty score (lower is easier to scan). */
export function qrPenalty(m: boolean[][]) {
  const n = m.length;
  let score = 0;
  const line = (get: (i: number) => boolean) => {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && get(i) === get(i - 1)) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    for (let i = 0; i + 11 <= n; i++) {
      let a = true;
      let b = true;
      for (let k = 0; k < 11; k++) {
        const v = get(i + k);
        if (v !== FINDER_A[k]) a = false;
        if (v !== FINDER_B[k]) b = false;
      }
      if (a) score += 40;
      if (b) score += 40;
    }
  };
  for (let y = 0; y < n; y++) line((x) => m[y][x]);
  for (let x = 0; x < n; x++) line((y) => m[y][x]);
  let dark = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (m[y][x]) dark++;
      if (x + 1 < n && y + 1 < n) {
        const c = m[y][x];
        if (m[y][x + 1] === c && m[y + 1][x] === c && m[y + 1][x + 1] === c) score += 3;
      }
    }
  }
  const total = n * n;
  score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return score;
}

/** Encodes text (as UTF-8 bytes) at level M in the smallest version that fits. */
export function encodeQr(text: string): QrCode {
  const bytes = new TextEncoder().encode(text);
  const version = pickVersion(bytes.length);
  const grid = new Grid(version);
  grid.placeCodewords(withEcc(dataBits(bytes, version), version));
  let best = 0;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    grid.applyMask(mask);
    grid.drawFormat(mask);
    const s = qrPenalty(grid.modules);
    if (s < bestScore) {
      best = mask;
      bestScore = s;
    }
    grid.applyMask(mask); // undo (XOR)
  }
  grid.applyMask(best);
  grid.drawFormat(best);
  return { version, mask: best, size: grid.size, modules: grid.modules };
}

// ---- drawing ------------------------------------------------------------------

/** Quiet zone the standard asks for, in modules. */
export const QR_QUIET = 4;

/** The three finder squares' top-left corners, in modules. */
export function finderOrigins(size: number): { key: "tl" | "tr" | "bl"; x: number; y: number }[] {
  return [
    { key: "tl", x: 0, y: 0 },
    { key: "tr", x: size - 7, y: 0 },
    { key: "bl", x: 0, y: size - 7 },
  ];
}

function inFinder(size: number, x: number, y: number) {
  return (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
}

/** Path for one finder: a ring and its centre (draw with fill-rule evenodd). */
export function finderPath(x: number, y: number) {
  return `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}h5v5h-5zM${x + 2} ${y + 2}h3v3h-3z`;
}

/**
 * One path per row for every dark module outside the finders, with
 * neighbouring modules merged into runs. Rows stay separate so the drawing
 * can be revealed row by row later.
 */
export function qrRowPaths(code: QrCode): { y: number; d: string }[] {
  const rows: { y: number; d: string }[] = [];
  for (let y = 0; y < code.size; y++) {
    let d = "";
    for (let x = 0; x < code.size; ) {
      if (!code.modules[y][x] || inFinder(code.size, x, y)) {
        x++;
        continue;
      }
      let len = 0;
      while (x + len < code.size && code.modules[y][x + len] && !inFinder(code.size, x + len, y)) len++;
      d += `M${x} ${y}h${len}v1h-${len}z`;
      x += len;
    }
    if (d) rows.push({ y, d });
  }
  return rows;
}

/** A complete standalone SVG (dark modules on white, with the quiet zone). */
export function qrSvg(text: string, opts: { scale?: number; dark?: string; light?: string } = {}) {
  const code = encodeQr(text);
  const scale = opts.scale ?? 8;
  const full = code.size + QR_QUIET * 2;
  const dark = opts.dark ?? "#000";
  const light = opts.light ?? "#fff";
  const finders = finderOrigins(code.size).map((f) => `<path fill-rule="evenodd" d="${finderPath(f.x, f.y)}"/>`).join("");
  const rows = qrRowPaths(code).map((r) => `<path d="${r.d}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-QR_QUIET} ${-QR_QUIET} ${full} ${full}" width="${full * scale}" height="${full * scale}" shape-rendering="crispEdges">` +
    `<rect x="${-QR_QUIET}" y="${-QR_QUIET}" width="${full}" height="${full}" fill="${light}"/>` +
    `<g fill="${dark}">${finders}${rows}</g></svg>`
  );
}
