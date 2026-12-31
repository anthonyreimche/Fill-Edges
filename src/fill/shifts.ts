// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The shifts a fill may copy by. A photo repeats itself by a few favoured
// shifts (a wave, a hedge, a course of bricks), which show as peaks when every
// patch near the edge is matched to its likest one elsewhere. Copying whole
// stretches by those shifts carries the pattern on past the edge (He and Sun,
// "Statistics of Patch Offsets for Image Completion").

import type { Canvas } from "./levels";

export interface Shift {
  x: number;
  y: number;
}

// Patches are (2·PATCH + 1) pixels square.
const PATCH = 2;
const ROUNDS = 6;
/** A match nearer than this share of the long edge is only the same thing again. */
const NEAREST = 1 / 16;
/** Peaks taken for each side, and for each corner. */
const SIDE_PEAKS = 16;
const CORNER_PEAKS = 8;
/** Peaks this close are one. */
const PEAK_APART = 3;

interface Matches {
  x: Int16Array;
  y: Int16Array;
  cost: Float32Array;
}

/** For each photo pixel `near` an edge, the shift to its likest patch at least
 *  `apart` away (PatchMatch: a neighbour's shift, then random ones nearer and
 *  nearer the best). */
function matches(c: Canvas, apart: number, near: (x: number, y: number) => boolean, random: () => number): Matches {
  const { w, rgb, known } = c;
  const x0 = c.photo.x + PATCH;
  const y0 = c.photo.y + PATCH;
  const x1 = c.photo.x + c.photo.w - PATCH - 1;
  const y1 = c.photo.y + c.photo.h - PATCH - 1;
  const found: Matches = {
    x: new Int16Array(w * c.h),
    y: new Int16Array(w * c.h),
    cost: new Float32Array(w * c.h).fill(Infinity),
  };
  const span = (2 * PATCH + 1) * 3;
  const cost = (x: number, y: number, dx: number, dy: number, limit: number): number => {
    let sum = 0;
    for (let j = -PATCH; j <= PATCH; j++) {
      const a = ((y + j) * w + x - PATCH) * 3;
      const b = ((y + dy + j) * w + x + dx - PATCH) * 3;
      for (let i = 0; i < span; i++) {
        const d = rgb[a + i] - rgb[b + i];
        sum += d * d;
      }
      if (sum >= limit) return sum;
    }
    return sum;
  };
  const tryShift = (o: number, x: number, y: number, dx: number, dy: number): void => {
    if (dx * dx + dy * dy < apart * apart || x + dx < x0 || x + dx > x1 || y + dy < y0 || y + dy > y1) return;
    if (!known[o + dy * w + dx]) return;
    const e = cost(x, y, dx, dy, found.cost[o]);
    if (e >= found.cost[o]) return;
    found.cost[o] = e;
    found.x[o] = dx;
    found.y[o] = dy;
  };
  const pw = x1 - x0 + 1;
  const ph = y1 - y0 + 1;
  for (let round = 0; round < ROUNDS; round++) {
    const step = round % 2 === 0 ? 1 : -1;
    for (let j = 0; j < ph; j++) {
      for (let i = 0; i < pw; i++) {
        const x = step > 0 ? x0 + i : x1 - i;
        const y = step > 0 ? y0 + j : y1 - j;
        const o = y * w + x;
        if (!known[o] || !near(x, y)) continue;
        if (round === 0) {
          for (let k = 0; k < 4; k++) tryShift(o, x, y, x0 + Math.floor(random() * pw) - x, y0 + Math.floor(random() * ph) - y);
        }
        for (const n of [o - step, o - step * w]) if (found.cost[n] < Infinity) tryShift(o, x, y, found.x[n], found.y[n]);
        for (let r = Math.max(pw, ph); r >= 1; r >>= 1) {
          tryShift(o, x, y, found.x[o] + Math.round((random() * 2 - 1) * r), found.y[o] + Math.round((random() * 2 - 1) * r));
        }
      }
    }
  }
  return found;
}

function median(values: Float32Array): number {
  const sample: number[] = [];
  for (let i = 0; i < values.length; i += 7) if (values[i] < Infinity) sample.push(values[i]);
  sample.sort((a, b) => a - b);
  return Math.max(1e-5, sample[sample.length >> 1] ?? 1e-5);
}

/** The shifts to fill canvas `c`'s hole by, strongest first for each side, then
 *  a few that reach into the photo from every part of the margin. */
export function shiftsOf(c: Canvas, random: () => number): Shift[] {
  const { photo } = c;
  const margin = { l: photo.x, t: photo.y, r: c.w - photo.x - photo.w, b: c.h - photo.y - photo.h };
  const reach = Math.max(margin.l, margin.t, margin.r, margin.b, 8);
  const band = reach * 2 + 16;
  const near = {
    l: (x: number) => x < photo.x + band,
    r: (x: number) => x >= photo.x + photo.w - band,
    t: (y: number) => y < photo.y + band,
    b: (y: number) => y >= photo.y + photo.h - band,
  };
  const found = matches(
    c,
    Math.max(photo.w, photo.h) * NEAREST,
    (x, y) => near.l(x) || near.r(x) || near.t(y) || near.b(y),
    random,
  );
  const typical = median(found.cost);

  const sides: { at: (x: number, y: number) => boolean; inward: (dx: number, dy: number) => boolean; peaks: number }[] = [
    { at: (x) => near.l(x), inward: (dx) => dx >= margin.l / 2, peaks: SIDE_PEAKS },
    { at: (x) => near.r(x), inward: (dx) => -dx >= margin.r / 2, peaks: SIDE_PEAKS },
    { at: (_, y) => near.t(y), inward: (_, dy) => dy >= margin.t / 2, peaks: SIDE_PEAKS },
    { at: (_, y) => near.b(y), inward: (_, dy) => -dy >= margin.b / 2, peaks: SIDE_PEAKS },
  ];
  for (const [a, b] of [[0, 2], [0, 3], [1, 2], [1, 3]]) {
    const p = sides[a];
    const q = sides[b];
    sides.push({
      at: (x, y) => p.at(x, y) && q.at(x, y),
      inward: (dx, dy) => p.inward(dx, dy) && q.inward(dx, dy),
      peaks: CORNER_PEAKS,
    });
  }

  const out: Shift[] = [];
  const add = (s: Shift): void => {
    if ((s.x !== 0 || s.y !== 0) && !out.some((o) => o.x === s.x && o.y === s.y)) out.push(s);
  };
  for (const side of sides) for (const s of peaksOf(c, found, typical, side)) add(s);
  const reachX = [0, margin.l + 2, -(margin.r + 2)];
  const reachY = [0, margin.t + 2, -(margin.b + 2)];
  for (const x of reachX) {
    for (const y of reachY) {
      add({ x, y });
      add({ x: Math.round(x * 1.7), y: Math.round(y * 1.7) });
    }
  }
  return out;
}

function peaksOf(
  c: Canvas,
  found: Matches,
  typical: number,
  side: { at: (x: number, y: number) => boolean; inward: (dx: number, dy: number) => boolean; peaks: number },
): Shift[] {
  const pw = c.photo.w;
  const ph = c.photo.h;
  const cols = 2 * pw + 1;
  const rows = 2 * ph + 1;
  const votes = new Float32Array(cols * rows);
  for (let y = c.photo.y; y < c.photo.y + ph; y++) {
    for (let x = c.photo.x; x < c.photo.x + pw; x++) {
      const o = y * c.w + x;
      if (found.cost[o] === Infinity || !side.at(x, y)) continue;
      const weight = Math.exp(-found.cost[o] / (2 * typical));
      // A shift that carries one patch onto its like carries the like back.
      for (const sign of [1, -1]) {
        const dx = sign * found.x[o];
        const dy = sign * found.y[o];
        if (side.inward(dx, dy)) votes[(dy + ph) * cols + dx + pw] += weight;
      }
    }
  }
  const strength = new Float32Array(votes.length);
  const voted: number[] = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const o = y * cols + x;
      if (votes[o] === 0) continue;
      voted.push(o);
      strength[o] =
        votes[o] +
        0.7 * (votes[o - 1] + votes[o + 1] + votes[o - cols] + votes[o + cols]) +
        0.5 * (votes[o - cols - 1] + votes[o - cols + 1] + votes[o + cols - 1] + votes[o + cols + 1]);
    }
  }
  voted.sort((a, b) => strength[b] - strength[a] || a - b);
  const peaks: Shift[] = [];
  for (const o of voted) {
    if (peaks.length === side.peaks) break;
    const s = { x: (o % cols) - pw, y: Math.floor(o / cols) - ph };
    if (!peaks.some((p) => Math.abs(p.x - s.x) <= PEAK_APART && Math.abs(p.y - s.y) <= PEAK_APART)) peaks.push(s);
  }
  return peaks;
}
