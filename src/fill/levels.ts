// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The photo on a canvas with a margin all round: what lies in the margin, and
// in any blank border inside the photo, is the hole a fill covers. The search
// runs coarse to fine over halvings of it.

/** Canvas pixels round the photo, on each side. */
export interface Margins {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Canvas {
  /** The canvas's size, margins included. */
  w: number;
  h: number;
  /** Where the photo sits on it. */
  photo: { x: number; y: number; w: number; h: number };
  /** Three values a pixel, the square root of linear light: even enough steps
   *  that a difference in shadow and one in highlight count alike. */
  rgb: Float32Array;
  /** 1 where the photo has a pixel, 0 in the hole. */
  known: Uint8Array;
}

/** A photo's linear colour, three values a pixel, rows from the top. */
export interface Picture {
  w: number;
  h: number;
  rgb: Float32Array;
}

/** What a photo is scaled to before the search: its bright tones near 1. */
const BRIGHT = 0.9;
const BRIGHT_SHARE = 0.95;
/** Canvas pixels the fill takes over along an edge it reaches past: a RAW's
 *  last few rows are the decoder's guess, off in colour, and would show as a
 *  line between photo and fill. */
export const RIM = 2;
/** Past this, square-rooted, a highlight is as good a match as any other. */
const CEILING = 1.6;

/** `picture` on a canvas with `margins`, and `blank` pixels of it (1 each) in
 *  the hole. The canvas grows to whole coarsest pixels on its right and bottom. */
export function canvasOf(picture: Picture, margins: Margins, blank: Uint8Array | null, multiple: number): Canvas {
  const { w: pw, h: ph } = picture;
  const up = (n: number) => Math.ceil(n / multiple) * multiple;
  const w = up(pw + margins.l + margins.r);
  const h = up(ph + margins.t + margins.b);
  const rgb = new Float32Array(w * h * 3);
  const known = new Uint8Array(w * h);
  const gain = 1 / exposureOf(picture, blank);
  const rim = (margin: number) => (margin > 0 ? RIM : 0);
  for (let y = rim(margins.t); y < ph - rim(margins.b); y++) {
    for (let x = rim(margins.l); x < pw - rim(margins.r); x++) {
      const i = y * pw + x;
      if (blank?.[i]) continue;
      const o = (y + margins.t) * w + x + margins.l;
      known[o] = 1;
      for (let c = 0; c < 3; c++) rgb[o * 3 + c] = Math.min(CEILING, Math.sqrt(Math.max(0, picture.rgb[i * 3 + c]) * gain));
    }
  }
  return { w, h, photo: { x: margins.l, y: margins.t, w: pw, h: ph }, rgb, known };
}

function exposureOf(picture: Picture, blank: Uint8Array | null): number {
  const lumas: number[] = [];
  const step = Math.max(1, Math.floor((picture.w * picture.h) / 20000));
  for (let i = 0; i < picture.w * picture.h; i += step) {
    if (!blank?.[i]) lumas.push(Math.max(picture.rgb[i * 3], picture.rgb[i * 3 + 1], picture.rgb[i * 3 + 2]));
  }
  lumas.sort((a, b) => a - b);
  const bright = lumas[Math.floor(lumas.length * BRIGHT_SHARE)] ?? 1;
  return bright > 1e-4 ? bright / BRIGHT : 1;
}

/** The canvas at half its size: a pixel is known when all four under it are. */
export function halve(c: Canvas): Canvas {
  const w = c.w >> 1;
  const h = c.h >> 1;
  const rgb = new Float32Array(w * h * 3);
  const known = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      let n = 0;
      for (let k = 0; k < 4; k++) {
        const i = (2 * y + (k >> 1)) * c.w + 2 * x + (k & 1);
        if (!c.known[i]) continue;
        n++;
        for (let ch = 0; ch < 3; ch++) rgb[o * 3 + ch] += c.rgb[i * 3 + ch];
      }
      known[o] = n === 4 ? 1 : 0;
      for (let ch = 0; ch < 3; ch++) rgb[o * 3 + ch] /= Math.max(1, n);
    }
  }
  const { x, y, w: pw, h: ph } = c.photo;
  return { w, h, photo: { x: x >> 1, y: y >> 1, w: pw >> 1, h: ph >> 1 }, rgb, known };
}

/** Numbers from 0 to 1 in a fixed order for each seed, so the same photo
 *  fills the same way every time. */
export function seeded(seed: number): () => number {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How unlike canvas pixels `a` and `b` are (indices), 0 to about 2.8. */
export function unlike(rgb: Float32Array, a: number, b: number): number {
  const r = rgb[a * 3] - rgb[b * 3];
  const g = rgb[a * 3 + 1] - rgb[b * 3 + 1];
  const l = rgb[a * 3 + 2] - rgb[b * 3 + 2];
  return Math.sqrt(r * r + g * g + l * l);
}

/** What a place with nothing to compare costs: as much as a strong mismatch. */
export const NO_MATCH = 0.25;
