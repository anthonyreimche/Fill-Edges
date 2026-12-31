// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// How much lighter or darker, in each channel, every copied pixel has to be so
// no seam shows: the copy keeps its own detail, its brightness meets the
// photo's at the edge and its neighbours' at every seam, and the difference
// spreads smoothly between (Poisson blending, solved on the logarithm of the
// light so a gain means the same in shadow and highlight).

import type { Field } from "./layout";
import type { Canvas } from "./levels";

/** Brightness is compared as the mean of this many pixels either way: a seam
 *  between two grains of sand is not a difference in light. */
const BLUR = 3;
/** Added to the light before its logarithm, so black compares with black. */
const FLOOR = 0.004;
/** The most two sides of a seam may ask of each other: a factor of two. */
const MOST = 0.7;
/** Draws a gain far from every edge back to none. */
const HOME = 2e-4;
const DONE = 1e-7;

/** Log gains, three values a canvas pixel, 0 on the photo. `start` is the
 *  solution on half the canvas, which this one begins from. */
export function gainsOf(c: Canvas, field: Field, start: { canvas: Canvas; gains: Float32Array } | null, rounds: number): Float32Array {
  const { w, h, known } = c;
  const light = logLight(c);
  const node = new Int32Array(w * h).fill(-1);
  const pixels: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (known[i]) continue;
    node[i] = pixels.length;
    pixels.push(i);
  }
  const n = pixels.length;
  const beside = new Int32Array(n * 4).fill(-1);
  const wanted = new Float32Array(n * 3);
  const weight = new Float32Array(n).fill(HOME);
  const held = (v: number) => Math.min(MOST, Math.max(-MOST, v));
  const read = (x: number, y: number): number => {
    const { photo } = c;
    const px = Math.min(photo.x + photo.w - 1, Math.max(photo.x, x));
    const py = Math.min(photo.y + photo.h - 1, Math.max(photo.y, y));
    return (py * w + px) * 3;
  };
  for (let i = 0; i < n; i++) {
    const o = pixels[i];
    const x = o % w;
    const y = Math.floor(o / w);
    const sx = field[2 * o];
    const sy = field[2 * o + 1];
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
      const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      weight[i] += 1;
      const there = read(nx + sx, ny + sy);
      if (known[q]) {
        const meets = meeting(c, nx, ny, sx, sy);
        for (let ch = 0; ch < 3; ch++) wanted[i * 3 + ch] += held(meets ? meets[ch] : light[q * 3 + ch] - light[there + ch]);
        continue;
      }
      beside[i * 4 + k] = node[q];
      const tx = field[2 * q];
      const ty = field[2 * q + 1];
      if (tx === sx && ty === sy) continue;
      const here = read(x + sx, y + sy);
      const hereByTheirs = read(x + tx, y + ty);
      const thereByTheirs = read(nx + tx, ny + ty);
      for (let ch = 0; ch < 3; ch++) {
        wanted[i * 3 + ch] -= held(0.5 * (light[there + ch] - light[thereByTheirs + ch] + light[here + ch] - light[hereByTheirs + ch]));
      }
    }
  }
  const gains = new Float32Array(w * h * 3);
  const guess = new Float32Array(n);
  for (let ch = 0; ch < 3; ch++) {
    if (start) {
      const { canvas, gains: from } = start;
      for (let i = 0; i < n; i++) {
        const x = Math.min(canvas.w - 1, (pixels[i] % w) >> 1);
        const y = Math.min(canvas.h - 1, Math.floor(pixels[i] / w) >> 1);
        guess[i] = from[(y * canvas.w + x) * 3 + ch];
      }
    }
    const right = new Float32Array(n);
    for (let i = 0; i < n; i++) right[i] = wanted[i * 3 + ch];
    solve(beside, weight, right, guess, rounds);
    for (let i = 0; i < n; i++) gains[pixels[i] * 3 + ch] = guess[i];
    guess.fill(0);
  }
  return gains;
}

const met: [number, number, number] = [0, 0, 0];

/** How much lighter, as a logarithm, the photo is round (x, y) than its copy
 *  by shift (sx, sy) there: over the same pixels on both sides, since round
 *  the photo's edge the pixels to be had all lie one way. */
function meeting(c: Canvas, x: number, y: number, sx: number, sy: number): readonly [number, number, number] | null {
  const { w, h, rgb, known } = c;
  const sums = [0, 0, 0, 0, 0, 0];
  let n = 0;
  for (let v = Math.max(0, y - BLUR, -sy); v <= Math.min(h - 1, y + BLUR, h - 1 - sy); v++) {
    for (let u = Math.max(0, x - BLUR, -sx); u <= Math.min(w - 1, x + BLUR, w - 1 - sx); u++) {
      const a = v * w + u;
      const b = (v + sy) * w + u + sx;
      if (!known[a] || !known[b]) continue;
      n++;
      for (let ch = 0; ch < 3; ch++) {
        sums[ch] += rgb[a * 3 + ch] ** 2;
        sums[3 + ch] += rgb[b * 3 + ch] ** 2;
      }
    }
  }
  if (n === 0) return null;
  for (let ch = 0; ch < 3; ch++) met[ch] = Math.log((sums[ch] / n + FLOOR) / (sums[3 + ch] / n + FLOOR));
  return met;
}

/** The logarithm of each pixel's light, meaned over the known pixels round it. */
function logLight(c: Canvas): Float32Array {
  const { w, h, rgb, known } = c;
  const row = (w + 1) * 4;
  const sums = new Float64Array(row * (h + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      const i = (y + 1) * row + (x + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const v = known[o] ? (k < 3 ? rgb[o * 3 + k] ** 2 : 1) : 0;
        sums[i + k] = v + sums[i - 4 + k] + sums[i - row + k] - sums[i - row - 4 + k];
      }
    }
  }
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const top = Math.max(0, y - BLUR) * row;
    const bottom = Math.min(h, y + BLUR + 1) * row;
    for (let x = 0; x < w; x++) {
      const left = Math.max(0, x - BLUR) * 4;
      const right = Math.min(w, x + BLUR + 1) * 4;
      const over = (k: number) => sums[bottom + right + k] - sums[top + right + k] - sums[bottom + left + k] + sums[top + left + k];
      const n = over(3);
      if (n < 0.5) continue;
      for (let k = 0; k < 3; k++) out[(y * w + x) * 3 + k] = Math.log(Math.max(0, over(k) / n) + FLOOR);
    }
  }
  return out;
}

/** Conjugate gradients on `weight·x − (its neighbours) = right`, from `x`. */
function solve(beside: Int32Array, weight: Float32Array, right: Float32Array, x: Float32Array, rounds: number): void {
  const n = x.length;
  const spread = (from: Float32Array, i: number): number => {
    let sum = weight[i] * from[i];
    for (let k = i * 4; k < i * 4 + 4; k++) if (beside[k] >= 0) sum -= from[beside[k]];
    return sum;
  };
  const left = new Float32Array(n);
  const way = new Float32Array(n);
  const moved = new Float32Array(n);
  let size = 0;
  for (let i = 0; i < n; i++) {
    left[i] = right[i] - spread(x, i);
    way[i] = left[i] / weight[i];
    size += left[i] * way[i];
  }
  for (let round = 0; round < rounds && size > DONE; round++) {
    let along = 0;
    for (let i = 0; i < n; i++) {
      moved[i] = spread(way, i);
      along += moved[i] * way[i];
    }
    const step = size / along;
    let next = 0;
    for (let i = 0; i < n; i++) {
      x[i] += step * way[i];
      left[i] -= step * moved[i];
      next += (left[i] * left[i]) / weight[i];
    }
    const turn = next / size;
    size = next;
    for (let i = 0; i < n; i++) way[i] = left[i] / weight[i] + turn * way[i];
  }
}
