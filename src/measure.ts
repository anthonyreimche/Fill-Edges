// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// What a fill is made from, read off frames of numbers: the photo's own
// colours, which places the frame shows past its edge, and what other tools do
// to its light by place.

import type { Margins, Picture } from "./fill/levels";
import type { Light } from "./textures";

/** A frame of numbers, four a pixel, rows from the top (api FloatFrame). */
export interface Numbers {
  data: Float32Array;
  width: number;
  height: number;
  /** False while a preview stood in for the photo. */
  finalSource?: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The grey the light is measured on. */
export const FLAT = 0.18;
/** Where every pixel is said to lie while the light is measured, across and
 *  down: far from the photo. */
export const NOWHERE = -1000;
/** The ramp's greys, as powers of two, from its left side to its right. */
export const RAMP = { from: -10, to: 4 } as const;

/** The logarithm of the light the tone tools were handed for each of what they
 *  gave, both to base two. `gave` rises. */
export interface ToneCurve {
  gave: Float32Array;
  had: Float32Array;
}

/** What the tone tools make of light, from a frame of the ramp they were run
 *  on, with `light` taken out of it first. */
export function toneCurveOf(ramp: Numbers, light: Light | null): ToneCurve {
  const { width, height, data } = ramp;
  const gave = new Float32Array(width);
  const had = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width;
    let sum = 0;
    for (let y = 0; y < height; y++) {
      const v = data[(y * width + x) * 4 + 1];
      sum += light ? v / relativeLight(light, u, (y + 0.5) / height, 1) : v;
    }
    gave[x] = Math.max(x > 0 ? gave[x - 1] + 1e-6 : -Infinity, Math.log2(Math.max(1e-9, sum / height)));
    had[x] = RAMP.from + (RAMP.to - RAMP.from) * u;
  }
  return { gave, had };
}

/** The light handed in for `v` given out. */
function toneUndone({ gave, had }: ToneCurve, v: number): number {
  const l = Math.log2(Math.max(1e-9, v));
  let low = 0;
  let high = gave.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (gave[mid] <= l) low = mid;
    else high = mid;
  }
  // Past either end, on in proportion.
  if (l <= gave[0]) return 2 ** (had[0] + l - gave[0]);
  if (l >= gave[high]) return 2 ** (had[high] + l - gave[high]);
  return 2 ** (had[low] + ((had[high] - had[low]) * (l - gave[low])) / (gave[high] - gave[low]));
}

const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** `frame`'s colours as the tone tools were handed them: `light` taken back
 *  out, then what `curve` says they made of each brightness. */
export function pictureOf(frame: Numbers, light: Light | null, curve: ToneCurve): Picture {
  const { width: w, height: h, data } = frame;
  const rgb = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = (x + 0.5) / w;
      const v = (y + 0.5) / h;
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c] / (light ? relativeLight(light, u, v, c) : 1);
      const bright = luminance(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
      if (bright <= 0) continue;
      const back = toneUndone(curve, bright) / bright;
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] *= back;
    }
  }
  return { w, h, rgb };
}

/** The parts of the photo a lens correction leaves out of the frame, on a
 *  coarse grid over it: 1 in a cell nothing shows. */
export interface Hidden {
  w: number;
  h: number;
  cells: Uint8Array;
}

/** Nearer its own place than this, a pixel hasn't been moved. */
const MOVED = 1e-3;

/** What a warp hides at the photo's edges: `frame` holds, as pastEdges takes
 *  it, where each pixel of the photo reads with nothing else moving it. A
 *  correction that zooms in to hide its own blank corners hides the photo's
 *  with them, often dark and smeared, and a fill mustn't bring them back. Null
 *  when nothing is hidden. */
export function hiddenEdges(frame: Numbers): Hidden | null {
  const { data, width, height } = frame;
  // Two pixels a cell each way, so a warp that spreads them leaves no gaps.
  const w = width >> 1;
  const h = height >> 1;
  const cells = new Uint8Array(w * h).fill(1);
  let moved = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = data[(y * width + x) * 4];
      const v = data[(y * width + x) * 4 + 1];
      if (Math.abs(u - (x + 0.5) / width) > MOVED || Math.abs(v - (y + 0.5) / height) > MOVED) moved = true;
      const cx = Math.floor(u * w);
      const cy = Math.floor(v * h);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) cells[cy * w + cx] = 0;
    }
  }
  if (!moved) return null;
  const outside = reachedFromEdges(cells, w, h);
  if (!outside.includes(1)) return null;
  // The cell the frame's edge runs through shows some of what is hidden.
  const grown = outside.slice();
  outside.forEach((out, o) => {
    if (out) for (const q of besides(o, w, h)) grown[q] = 1;
  });
  return { w, h, cells: grown };
}

/** The cells beside cell `o` of a `w` × `h` grid. */
function besides(o: number, w: number, h: number): number[] {
  const x = o % w;
  const out: number[] = [];
  if (x > 0) out.push(o - 1);
  if (x < w - 1) out.push(o + 1);
  if (o >= w) out.push(o - w);
  if (o + w < w * h) out.push(o + w);
  return out;
}

/** The 1s of `cells` joined to the grid's edges through other 1s. */
function reachedFromEdges(cells: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const list: number[] = [];
  const reach = (o: number): void => {
    if (!cells[o] || out[o]) return;
    out[o] = 1;
    list.push(o);
  };
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) reach(y * w + x);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) reach(y * w + x);
  for (let i = 0; i < list.length; i++) besides(list[i], w, h).forEach(reach);
  return out;
}

/** Whether place (u, v) of the photo, from 0 to 1, is one `hidden` hides. */
function isHidden(hidden: Hidden | null, u: number, v: number): boolean {
  if (!hidden) return false;
  const { w, h, cells } = hidden;
  const x = Math.min(w - 1, Math.max(0, Math.floor(u * w)));
  const y = Math.min(h - 1, Math.max(0, Math.floor(v * h)));
  return cells[y * w + x] === 1;
}

/** `light` at place (u, v) against its middle's. */
const relativeLight = (light: Light, u: number, v: number, c: number): number => Math.exp(lightAt(light, u, v, c) - lightAt(light, 0.5, 0.5, c));

/** `light` at place (u, v), blended between cells and carried on past the outer
 *  ones' middles, as the light stage reads it. */
function lightAt({ w, h, log }: Light, u: number, v: number, c: number): number {
  const gx = Math.min(w - 2, Math.max(0, Math.floor(u * w - 0.5)));
  const gy = Math.min(h - 2, Math.max(0, Math.floor(v * h - 0.5)));
  const fx = u * w - 0.5 - gx;
  const fy = v * h - 0.5 - gy;
  const at = (x: number, y: number) => log[(y * w + x) * 3 + c];
  return (at(gx, gy) * (1 - fx) + at(gx + 1, gy) * fx) * (1 - fy) + (at(gx, gy + 1) * (1 - fx) + at(gx + 1, gy + 1) * fx) * fy;
}

/** Shares of the photo's own width (l, r) and height (t, b) its frame reaches
 *  past each edge by, and whether the crop shows any of that. */
export interface Past {
  l: number;
  t: number;
  r: number;
  b: number;
  shown: boolean;
}

/** Nearer an edge than this, a place counts as in the photo. */
const NEAR = 5e-4;

/** `frame` holds, in red and green, where each pixel of the whole uncropped
 *  frame lies in the photo; `crop` is the part of it the photo shows. What
 *  `hidden` hides is as good as past the edge. */
export function pastEdges(frame: Numbers, crop: Rect, hidden: Hidden | null = null): Past {
  const { data, width, height } = frame;
  const past: Past = { l: 0, t: 0, r: 0, b: 0, shown: false };
  const px = 1 / width;
  const py = 1 / height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = data[(y * width + x) * 4];
      const v = data[(y * width + x) * 4 + 1];
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
      if (Math.max(-u, -v, u - 1, v - 1) <= NEAR && !isHidden(hidden, u, v)) continue;
      past.l = Math.max(past.l, -u);
      past.t = Math.max(past.t, -v);
      past.r = Math.max(past.r, u - 1);
      past.b = Math.max(past.b, v - 1);
      const fx = (x + 0.5) * px;
      const fy = (y + 0.5) * py;
      if (fx > crop.x - px && fx < crop.x + crop.width + px && fy > crop.y - py && fy < crop.y + crop.height + py) past.shown = true;
    }
  }
  return past;
}

/** A margin grows in steps of the long edge this many to it, so a fill still
 *  covers the frame after a small change of angle, as it was. */
const STEPS = 32;
/** Shares of the frame a place may lie past what a small frame shows of it. */
const SLACK = 0.004;
/** No margin is wider than this share of its side: past it stays blank. */
const WIDEST = 0.5;
/** The long edges a fill may be worked out at, and the most pixels of hole. */
const EDGES = [1024, 768, 512] as const;
const MOST_HOLE = 320_000;

export interface Plan {
  /** The long edge to read the photo at. */
  edge: number;
  margins: Margins;
}

/** The size and margins to fill a photo `aspect` wide and 1 high at, whose
 *  frame reaches `past` its edges. */
export function planFor(past: Past, aspect: number): Plan {
  const wide = aspect >= 1;
  const across = wide ? 1 : aspect;
  const down = wide ? 1 / aspect : 1;
  const steps = (share: number, side: number) =>
    share <= 0 ? 0 : Math.min(Math.ceil((share + SLACK) * side * STEPS), Math.floor(WIDEST * side * STEPS));
  const counts = { l: steps(past.l, across), t: steps(past.t, down), r: steps(past.r, across), b: steps(past.b, down) };
  const hole = (edge: number) => {
    const step = edge / STEPS;
    const w = across * edge;
    const h = down * edge;
    return (w + (counts.l + counts.r) * step) * (h + (counts.t + counts.b) * step) - w * h;
  };
  const edge = EDGES.find((e) => hole(e) <= MOST_HOLE) ?? EDGES[EDGES.length - 1];
  const step = edge / STEPS;
  return { edge, margins: { l: counts.l * step, t: counts.t * step, r: counts.r * step, b: counts.b * step } };
}

/** Cells across the longer side of the light's grid. */
const CELLS = 320;
/** Light that differs across the photo by less than this needs no grid. */
const NOTHING = 0.004;

/** What the photo's tools do to its light by place, from a frame of one grey
 *  they were run on; null when that comes out as even as it went in. What
 *  `hidden` hides takes the light beside it: a lens's correction climbs
 *  steeply in corners it never means to show. */
export function lightOf(frame: Numbers, hidden: Hidden | null = null): Light | null {
  const scale = CELLS / Math.max(frame.width, frame.height);
  const w = Math.max(2, Math.round(frame.width * scale));
  const h = Math.max(2, Math.round(frame.height * scale));
  const sums = new Float64Array(w * h * 3);
  const counts = new Float64Array(w * h);
  for (let y = 0; y < frame.height; y++) {
    const row = Math.floor((y * h) / frame.height) * w;
    for (let x = 0; x < frame.width; x++) {
      if (isHidden(hidden, (x + 0.5) / frame.width, (y + 0.5) / frame.height)) continue;
      const cell = row + Math.floor((x * w) / frame.width);
      counts[cell]++;
      for (let c = 0; c < 3; c++) sums[cell * 3 + c] += frame.data[(y * frame.width + x) * 4 + c];
    }
  }
  const log = new Float32Array(w * h * 3);
  let least = Infinity;
  let most = -Infinity;
  for (let i = 0; i < log.length; i++) {
    const n = counts[Math.floor(i / 3)];
    if (n === 0) continue;
    log[i] = Math.log(Math.max(1e-4, sums[i] / n));
    least = Math.min(least, log[i]);
    most = Math.max(most, log[i]);
  }
  spreadOver(log, counts, w, h);
  return most - least < NOTHING ? null : { w, h, log };
}

/** Gives each cell of `log` that counted nothing the mean of the cells beside
 *  it that have a value, a ring at a time. */
function spreadOver(log: Float32Array, counts: Float64Array, w: number, h: number): void {
  const have = Uint8Array.from(counts, (n) => (n > 0 ? 1 : 0));
  if (!have.includes(1)) return;
  while (have.includes(0)) {
    const ring: number[] = [];
    for (let o = 0; o < w * h; o++) {
      if (have[o]) continue;
      const beside = besides(o, w, h).filter((q) => have[q] === 1);
      if (beside.length === 0) continue;
      for (let c = 0; c < 3; c++) log[o * 3 + c] = beside.reduce((sum, q) => sum + log[q * 3 + c], 0) / beside.length;
      ring.push(o);
    }
    for (const o of ring) have[o] = 1;
  }
}
