// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// Which shift fills each pixel of the hole, on the coarsest canvas: the
// choice whose seams show least, both along the photo's edge and between
// stretches copied from different places. Each shift in turn takes every pixel
// it improves, all at once, by a minimum cut (alpha expansion, Boykov, Veksler
// and Zabih).

import { Flow } from "./flow";
import { NO_MATCH, unlike, type Canvas } from "./levels";
import type { Shift } from "./shifts";

/** What meeting the photo badly costs against a seam inside the fill. */
const EDGE_WEIGHT = 3;
/** The photo's own pixels a fill pixel this near is held against. */
const EDGE_REACH = 3;
/** What any seam costs, however well its sides agree. */
const SEAM = 0.006;
const SWEEPS = 2;
/** What a shift that points outside the photo costs. */
const NOWHERE = 1e6;
/** How much dearer another variation may make a shift. */
const VARIETY = 0.8;

/** Two values a canvas pixel: the shift its copy comes by, 0, 0 on the photo. */
export type Field = Int16Array;

/** The hole of `c` filled by `shifts`. `random` makes some of them dearer, for
 *  another fill of the same photo; without it the likeliest wins. */
export function layOut(c: Canvas, shifts: readonly Shift[], random: (() => number) | null): Field {
  const { w, h, rgb, known } = c;
  const field: Field = new Int16Array(w * h * 2);
  const node = new Int32Array(w * h).fill(-1);
  const pixels: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (known[i]) continue;
    node[i] = pixels.length;
    pixels.push(i);
  }
  const n = pixels.length;
  const count = shifts.length;
  if (n === 0 || count === 0) return field;

  const source = (o: number, k: number): number => {
    const x = (o % w) + shifts[k].x;
    const y = Math.floor(o / w) + shifts[k].y;
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    return known[y * w + x] ? y * w + x : -1;
  };
  const dearer = shifts.map(() => (random ? 1 + VARIETY * random() : 1));
  const own = ownCosts(c, pixels, shifts, source, dearer);

  const label = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let k = 1; k < count; k++) if (own[i * count + k] < own[i * count + best]) best = k;
    label[i] = best;
  }

  const unlikeAt = (o: number, a: number, b: number): number => {
    const p = source(o, a);
    const q = source(o, b);
    return p < 0 || q < 0 ? NO_MATCH : unlike(rgb, p, q);
  };
  const seam = (i: number, j: number, a: number, b: number): number =>
    a === b ? 0 : SEAM + unlikeAt(pixels[i], a, b) + unlikeAt(pixels[j], a, b);

  const flow = new Flow(n + 2, n * 3 + 2);
  const id = new Int32Array(n);
  const take = new Float32Array(n);
  const keep = new Float32Array(n);
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    let changed = false;
    for (let k = 0; k < count; k++) {
      let asked = 0;
      for (let i = 0; i < n; i++) id[i] = label[i] !== k && own[i * count + k] < NOWHERE ? asked++ : -1;
      if (asked === 0) continue;
      const s = asked;
      const t = asked + 1;
      flow.reset(asked + 2);
      take.fill(0, 0, asked);
      keep.fill(0, 0, asked);
      for (let i = 0; i < n; i++) {
        if (id[i] < 0) continue;
        take[id[i]] += own[i * count + k];
        keep[id[i]] += own[i * count + label[i]];
      }
      const pair = (i: number, j: number): void => {
        const p = id[i];
        const q = id[j];
        if (p < 0 && q < 0) return;
        const both = seam(i, j, label[i], label[j]);
        if (q < 0) {
          take[p] += seam(i, j, k, label[j]);
          keep[p] += both;
          return;
        }
        if (p < 0) {
          take[q] += seam(i, j, label[i], k);
          keep[q] += both;
          return;
        }
        // The cost of each choice of the two, written as one term a pixel and
        // one between them, which a cut can carry while it isn't negative.
        const first = seam(i, j, k, label[j]);
        const second = seam(i, j, label[i], k);
        if (first > both) take[p] += first - both;
        else keep[p] += both - first;
        keep[q] += first;
        const between = first + second - both;
        if (between > 0) flow.edge(p, q, 0, between);
      };
      for (let i = 0; i < n; i++) {
        const o = pixels[i];
        if ((o + 1) % w !== 0 && node[o + 1] >= 0) pair(i, node[o + 1]);
        if (o + w < w * h && node[o + w] >= 0) pair(i, node[o + w]);
      }
      for (let p = 0; p < asked; p++) {
        const gain = keep[p] - take[p];
        if (gain > 0) flow.edge(s, p, gain, 0);
        else if (gain < 0) flow.edge(p, t, -gain, 0);
      }
      const taken = flow.cut(s, t);
      for (let i = 0; i < n; i++) {
        if (id[i] < 0 || !taken(id[i])) continue;
        label[i] = k;
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (let i = 0; i < n; i++) {
    field[pixels[i] * 2] = shifts[label[i]].x;
    field[pixels[i] * 2 + 1] = shifts[label[i]].y;
  }
  return field;
}

/** What each shift costs each pixel by itself: NOWHERE when it has no source,
 *  and near the photo, how unlike the photo's pixels there are to the ones the
 *  shift would put in their place. */
function ownCosts(
  c: Canvas,
  pixels: readonly number[],
  shifts: readonly Shift[],
  source: (o: number, k: number) => number,
  dearer: readonly number[],
): Float32Array {
  const { w, h, rgb, known } = c;
  const own = new Float32Array(pixels.length * shifts.length);
  const beside: number[] = [];
  pixels.forEach((o, i) => {
    const x = o % w;
    const y = Math.floor(o / w);
    beside.length = 0;
    for (let v = Math.max(0, y - EDGE_REACH); v <= Math.min(h - 1, y + EDGE_REACH); v++) {
      for (let u = Math.max(0, x - EDGE_REACH); u <= Math.min(w - 1, x + EDGE_REACH); u++) {
        if (known[v * w + u]) beside.push(v * w + u);
      }
    }
    for (let k = 0; k < shifts.length; k++) {
      const at = i * shifts.length + k;
      if (source(o, k) < 0) {
        own[at] = NOWHERE;
        continue;
      }
      if (beside.length === 0) {
        own[at] = (dearer[k] - 1) * SEAM;
        continue;
      }
      let sum = 0;
      let n = 0;
      for (const p of beside) {
        const q = source(p, k);
        if (q < 0) continue;
        sum += unlike(rgb, p, q);
        n++;
      }
      own[at] = EDGE_WEIGHT * dearer[k] * (n > 0 ? sum / n : NO_MATCH);
    }
  });
  return own;
}
