// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// The blank borders a photo was saved with, such as the black corners of a
// panorama: one flat colour, pure black or pure white, that reaches the
// photo's edge.

import type { Picture } from "./levels";

/** Flat to within what a small rendering of the photo rounds by. */
const BLACK = 2e-4;
const WHITE = 0.995;
/** A speck of black at the edge is not a border. */
const LEAST_SHARE = 0.0005;
/** Pixels round the blank taken with it: they hold a mix of blank and photo,
 *  and a JPEG's rings about so hard an edge. */
const GROW = 3;

/** 1 for each pixel of `picture` in a blank border, or null when it has none. */
export function blankBorders(picture: Picture): Uint8Array | null {
  const { w, h, rgb } = picture;
  const flat = (o: number, test: (v: number) => boolean) => test(rgb[o * 3]) && test(rgb[o * 3 + 1]) && test(rgb[o * 3 + 2]);
  const blank = new Uint8Array(w * h);
  let found = false;
  for (const test of [(v: number) => v <= BLACK, (v: number) => v >= WHITE]) {
    const seen = new Uint8Array(w * h);
    for (let i = 0; i < 2 * (w + h); i++) {
      const start = i < w ? i : i < 2 * w ? (h - 1) * w + i - w : i < 2 * w + h ? (i - 2 * w) * w : (i - 2 * w - h) * w + w - 1;
      if (seen[start] || !flat(start, test)) continue;
      const list = [start];
      seen[start] = 1;
      for (let k = 0; k < list.length; k++) {
        const o = list[k];
        const x = o % w;
        for (const q of [x > 0 ? o - 1 : -1, x < w - 1 ? o + 1 : -1, o - w, o + w]) {
          if (q < 0 || q >= w * h || seen[q] || !flat(q, test)) continue;
          seen[q] = 1;
          list.push(q);
        }
      }
      if (list.length < w * h * LEAST_SHARE) continue;
      for (const o of list) blank[o] = 1;
      found = true;
    }
  }
  if (!found || blank.every((b) => b === 1)) return null;
  for (let step = 0; step < GROW; step++) {
    const from = blank.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!from[y * w + x]) continue;
        for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) {
          for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) blank[v * w + u] = 1;
        }
      }
    }
  }
  return blank;
}
